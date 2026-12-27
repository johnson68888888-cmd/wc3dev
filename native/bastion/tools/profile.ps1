# Run from the repository root. Each pass starts a fresh copy in its own output directory.
param(
    [Parameter(Mandatory)][string]$Game,
    [Parameter(Mandatory)][string]$Destination,
    [int]$Rounds=3,
    [string[]]$Modes=@('mass','five','battle')
)
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath($Destination)
$gamePath=(Resolve-Path -LiteralPath $Game).Path
for ($i=1; $i -le $Rounds; $i++) {
    $folder=Join-Path $root "run$i"
    New-Item -ItemType Directory -Path $folder -Force | Out-Null
    foreach ($mode in $Modes) {
        $log=Join-Path $folder "$mode.log"
        $output=Join-Path $folder "$mode-engine.log"
        node experiments/godot-siege/exclusive.mjs $gamePath --log-file $log `
            --resolution 1920x1080 --disable-vsync --quit-after 18000 -- qa $folder perf $mode *> $output
        if ($LASTEXITCODE -or !(Test-Path $log) -or !(Select-String -LiteralPath $log -Pattern 'PROFILE failures=0') -or
            (Select-String -CaseSensitive -LiteralPath $log -Pattern 'ERROR|FAIL|WARN')) {
            Get-Content -LiteralPath $output -Tail 15
            throw "Profile failed for $mode. Inspect $log"
        }
        Write-Output "Run $i  $mode  $(Get-Date -Format HH:mm:ss)"
        Select-String -LiteralPath $log -Pattern '^PROFILE ' | ForEach-Object { $_.Line }
    }
}
node native/bastion/tools/percentiles.mjs $root
if ($LASTEXITCODE) { throw 'Analysis failed.' }
