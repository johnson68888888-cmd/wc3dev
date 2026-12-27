# Start in the repository root after building bastion-replay and the portable game.
# The client uses a private slot below Destination. Each verification creates a new process.
param(
    [Parameter(Mandatory)][string]$Game,
    [Parameter(Mandatory)][string]$Destination,
    [ValidateSet('coop','brawl','observe')][string[]]$Modes=@('coop','brawl'),
    [switch]$VerifyOnly
)
$ErrorActionPreference = 'Stop'
$client = (Resolve-Path -LiteralPath $Game).Path
$data = Join-Path (Split-Path -Parent $client) 'BastionGodot/data'
$root = [IO.Path]::GetFullPath($Destination)
$verifier = (Resolve-Path -LiteralPath 'native/bastion/target/release/bastion-replay.exe').Path
$lockFile = if ($env:GPU_BENCH_LOCK) { $env:GPU_BENCH_LOCK } else { 'shots/gpu-bench.lock' }
foreach ($mode in $Modes) {
    $folder = Join-Path $root $mode
    $log = Join-Path $folder 'engine.log'
    $record = Join-Path $folder 'record.json'
    $save = Join-Path $folder 'qa-save.v9'
    if (!$VerifyOnly) {
        if (Test-Path -LiteralPath $record) { throw "Choose a new destination to retain the previous match in $folder" }
        New-Item -ItemType Directory -Path $folder -Force | Out-Null
        $deadline = [DateTime]::UtcNow.AddMinutes(15)
        while (Test-Path -LiteralPath $lockFile) {
            if ([DateTime]::UtcNow -gt $deadline) { throw 'GPU is in use.' }
            Start-Sleep -Milliseconds 500
        }
        node experiments/godot-siege/exclusive.mjs $client --log-file $log --resolution 1920x1080 --disable-vsync `
            --quit-after 2000000 -- qa $folder company $mode *> (Join-Path $folder 'stdout.log')
        if ($LASTEXITCODE) { throw "Game failed. Inspect $log" }
    }
    if (!(Select-String -LiteralPath $log -Pattern '^COMPANY failures=0') -or
        (Select-String -LiteralPath $log -CaseSensitive -Pattern 'ERROR|FAIL|WARN')) { throw "Inspect $log" }
    foreach ($name in 'deployment','opening','delegation','checkpoint','fighting','settlement','restored') {
        if (!(Test-Path -LiteralPath (Join-Path $folder "$name.jpg"))) { throw "Missing $mode $name" }
    }
    if ($mode -eq 'observe' -and !(Test-Path -LiteralPath (Join-Path $folder 'observing.jpg'))) {
        throw 'Observer mode was never reached.'
    }
    $first = Join-Path $folder 'first.csv'
    $rows = foreach ($job in 'first','second','restored') {
        $output = Join-Path $folder "$job.csv"
        $params = @($data,$record,$output)
        if ($job -ne 'first') { $params += @('--compare',$first) }
        if ($job -eq 'restored') { $params += @('--save',$save) }
        $line = & $verifier @params
        if ($LASTEXITCODE) { throw "Verification failed for $mode $job" }
        Write-Host "$mode $job  $line"
        "$job $line"
    }
    $rows | Set-Content -LiteralPath (Join-Path $folder 'verification.txt') -Encoding utf8
    Get-Content -LiteralPath $first -Tail 1
}
