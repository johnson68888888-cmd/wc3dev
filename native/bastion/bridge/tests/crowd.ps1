# Count the frame fixtures headless or ask the shared bench for a timed 4K comparison.
param([switch]$Gpu, [switch]$Frames, [string]$Project)

$ErrorActionPreference = 'Stop'
if ($Frames -and !$Gpu) { throw 'Live frame timing requires -Gpu' }
$native = (Resolve-Path -LiteralPath "$PSScriptRoot/../..").Path
if (!$Project) { $Project = "$native/out" }
$projectPath = (Resolve-Path -LiteralPath $Project).Path
$base = "$native/../../shots/crowd"
$folder = (New-Item -ItemType Directory -Path "$base/run-$([guid]::NewGuid().ToString('N'))").FullName
$log = Join-Path $folder 'godot.log'
$mode = if ($Frames) { 'frames' } elseif ($Gpu) { 'gpu' } else { 'headless' }
Write-Output "$mode $folder"

# The normal bench launcher owns the lock and restores the off-desktop window settings.
$launch = @'
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { logProblems, summarize } from './native/bastion/tools/frame_report.mjs';
import { quiet } from './native/bastion/tools/gpu_session.mjs';
const [mode, game, project, log, script, folder] = process.argv.slice(1);
const args = ['--path', project, '--log-file', log];
if (mode === 'frames') args.push('--', 'qa', folder, 'perf', 'frames');
else args.push('--script', script, '--', 'qa', folder);
const options = { timeout: 180000 };
process.exitCode = mode === 'headless'
  ? spawnSync(game, ['--headless', ...args], { ...options, windowsHide: true, stdio: 'inherit' }).status ?? 1
  : await quiet(game, ['--position', '20000,0', '--disable-vsync', ...args], options);
if (mode === 'frames' && !process.exitCode) {
  const issues = logProblems(readFileSync(log, 'utf8'));
  if (issues.length) throw Error(issues.join('\n'));
  const data = JSON.parse(readFileSync(folder + '/samples.json', 'utf8'));
  for (const { id, median } of summarize(data)) console.log(id, 'main P95 ms', median.main95ms);
}
'@
Push-Location -LiteralPath "$native/../.."
try {
    node --input-type=module -e $launch $mode "$native/out/engine.exe" $projectPath $log `
        "$PSScriptRoot/crowd.gd" $folder
    $result = $LASTEXITCODE
} finally {
    Pop-Location
}
$report = Get-Content -LiteralPath $log -Raw -Encoding UTF8
$done = if ($Frames) { 'FRAMES failures=0 samples=21' } else { 'CROWD failures=0' }
if ($result -ne 0 -or $report -notmatch $done -or $report -match '(?m)^(SCRIPT ERROR|FAIL )') {
    throw "Incomplete crowd probe, see $log"
}
