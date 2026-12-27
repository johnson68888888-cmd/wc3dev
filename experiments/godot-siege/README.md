# Godot siege experiment

This standalone renderer shares one fixed encounter with Bastion3D. It does not modify or ship with the game.
Use Node 24, the repository dependencies, Chromium with hardware WebGPU, Godot 4.7.2 and FFmpeg on Windows.
Run from the repository root in a separate worktree after `npm ci` and `npm run build`.
All output stays in `shots/duel`.
Use an absolute shared `GPU_BENCH_LOCK` when several worktrees use the same GPU. Keep other heavy jobs idle.

```powershell
$lab = 'experiments/godot-siege'
function Invoke-SiegeGpu([string]$job,[string]$tag,[string]$order) {
  node "$lab/exclusive.mjs" node "$lab/$job.mjs" $tag $order
  if ($LASTEXITCODE -ne 0) { throw "Failed $tag" }
}
node "$lab/prepare.mjs"
node "$lab/assets.mjs"
node "$lab/stream.mjs"
node "$lab/web-build.mjs"
Invoke-SiegeGpu web surface
Invoke-SiegeGpu web hashprobe
node "$lab/verify.mjs"
Invoke-SiegeGpu web stock-c 11111
Invoke-SiegeGpu web web-a 100110
Invoke-SiegeGpu stream live-c 210102021
node "$lab/measure.mjs" stock-c web-a live-c
Invoke-SiegeGpu web film
node "$lab/exclusive.mjs" godot_console.exe --path "$lab/game" --disable-vsync -- film "$PWD/shots/duel"
node "$lab/movie.mjs"
godot.exe --path "$lab/game"
```

The viewer plays captured poses. Keys 1–7 change camera, arrows step, Space pauses, S halves speed and F cycles effects.
Live trials use the original 20 Hz simulation on a separate local Node process. They transfer unit poses and contacts.
Boss choreography comes from the verified run. Native effects, troop materials, shadows and contact budgets differ.
All five cast at the same step. Extra durability preserves both lines. The window spans 120 steps, including hit stops
in the current client. Full-view FPS measures app frame intervals. The footage uses a separate simulation clock.
The unmodified production build is the baseline. A second build exposes a render switch and a capture clock.
The experiment compares prototypes and cannot predict the frame rate of a complete port.
