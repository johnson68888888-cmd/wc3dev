# Sample private commit only for the PID the launched copy publishes to its own fresh log.
param([Parameter(Mandatory)][string]$Game,[Parameter(Mandatory)][string]$Destination)
$ErrorActionPreference='Stop'
$folder=[IO.Path]::GetFullPath($Destination)
New-Item -ItemType Directory -Force -Path $folder |Out-Null
$gamePath=(Resolve-Path -LiteralPath $Game).Path
$engine=Join-Path (Split-Path $gamePath) 'BastionGodot/engine.exe'
$log=Join-Path $folder ('worker-'+[guid]::NewGuid().ToString('N')+'.log')
$info=[Diagnostics.ProcessStartInfo]::new('node')
$info.UseShellExecute=$false
$info.CreateNoWindow=$true
foreach ($item in @('experiments/godot-siege/exclusive.mjs',$gamePath,'--log-file',$log,
 '--disable-vsync','--resolution','1920x1080','--quit-after','24000','--','qa',$folder,'quick','thread')){
 $info.ArgumentList.Add($item)
}
$child=[Diagnostics.Process]::Start($info)
$data=@()
while (!$child.WaitForExit(40)) {
 if (!(Test-Path -LiteralPath $log)) { continue }
 $rows=Select-String -LiteralPath $log -Pattern '^MEMORY '
 if (!$rows -or $rows.Count -le $data.Count){continue}
 $line=@($rows)[-1].Line.Split(' ')
 $app=Get-Process -Id ([int]$line[1]) -ErrorAction SilentlyContinue
 if (!$app -or $app.Path -ne [IO.Path]::GetFullPath($engine)){continue}
 $data += [pscustomobject]@{
     switch=[int]$line[2]
     map=[int]$line[3]
     privateMiB=[math]::Round($app.PrivateMemorySize64/1MB,2)
     residentMiB=[math]::Round($app.WorkingSet64/1MB,2)
     staticMiB=[math]::Round([double]$line[4]/1MB,2)
     videoMiB=[math]::Round([double]$line[5]/1MB,2)
     nodes=$line[6]
 }
}
$data | Export-Csv -NoTypeInformation -Path (Join-Path $folder 'memory.csv')
$data | Format-Table
Select-String -Path $log -Pattern 'FAIL|WARN|ERROR|^CLOCK|failures=' -CaseSensitive | ForEach-Object { $_.Line }
if ($child.ExitCode -or $data.Count -ne 14 -or !(Select-String -Path $log -Pattern 'THREAD QA failures=0') -or
 (Select-String -Path $log -Pattern 'FAIL|WARN|ERROR' -CaseSensitive)){throw "Worker QA failed. See $log"}
