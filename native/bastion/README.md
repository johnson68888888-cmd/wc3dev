# Bastion on Godot

Windows x64 migration branch. The simulation is an in-process Rust GDExtension. Only the offline converters use Node.
Use PowerShell 7, Node 24, Rust stable MSVC, the Windows SDK, FFmpeg and Godot 4.7.2. Run from the repository root.
The initial terrain bake needs the repository's Chromium with hardware WebGPU. Retain its output for incremental builds.

```powershell
npm ci
npm run build
$lab = 'experiments/godot-siege'
node "$lab/prepare.mjs"
node "$lab/web-build.mjs"
node "$lab/exclusive.mjs" node "$lab/web.mjs" surface
node native/bastion/tools/art.mjs
cargo test --release --locked --manifest-path native/bastion/Cargo.toml
./native/bastion/tools/portable.ps1
$game = 'shots/godot-native/尸潮孤城-Godot.exe'
node "$lab/exclusive.mjs" $game --resolution 1920x1080 --disable-vsync -- qa "$PWD/shots/duel"
```

The portable script also stages a development project in `native/bastion/out`. Open it with `godot.exe --path`.
Rerun art.mjs when the shared models, sounds, map or tables change. Rebuild the portable client after any change.
Keep the executable and BastionGodot together. Saves in user://campaign.v1 are independent of the web version.
Controls include drag select, Shift add, right-click move or rally, WASD, middle drag, wheel, Space and F5/F9.
F1 selects the hero, F2 the command centre, Ctrl+A the army, B construction, H hold and X stop.

This first campaign uses the central 192 m of one terrain, ten build options, six recruits and four basic heroes.
The nine waves, final king and army drill share the same simulation. Hero skills, technology, five calamities,
other maps, full AI, fog and weather are outside this slice. A drill starts with 10,000 attackers and 4,000 allies.
It is live combat with casualties. Do not compare it to the earlier synchronized five-cast or other army workloads.

Keep 20 steps per game second. At 5x, below 95% completion over 100 due steps drops to 3x. Keep the debt.
Exclude pause and count hit stops by effective game time. Replay every accepted command in order at its original step.
Use packed draw buffers per update. Never clone world state per frame. Set GPU_BENCH_LOCK across worktrees.
Report frame intervals, CPU per step including packet generation and viewport CPU/GPU separately. They can overlap.
QA runs from step zero in a private save slot, then profiles 16 seconds at 1x with selection, health bars and audio.
