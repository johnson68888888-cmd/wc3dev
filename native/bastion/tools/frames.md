# Check the interface and compare live frame times

Run from the repository root with the matching client staged in `native/bastion/out`.
Use a fresh folder for each interface run. It holds private preferences, saves, replays and captures.

```powershell
$qa = (New-Item -ItemType Directory "shots/ui-$(Get-Date -Format yyyyMMdd-HHmmss)").FullName
$game = 'native/bastion/out'
node native/bastion/tools/quiet.mjs "$game/engine.exe" --path $game --disable-vsync -- qa $qa ui
node native/bastion/tools/quiet.mjs --check
node native/bastion/tools/frames.mjs --save
# After staging the change, run the comparison on the same card.
node native/bastion/tools/frames.mjs --against shots/frames/baseline.json
```

The launcher self-test (`quiet.mjs --check`) runs the lock, CLI and statistics tests without a GPU.
Append `only=hud,field,spoils` to select tours. Other names are `menu,play,city,hero,siege,menus`.
Construction starts from a funded snapshot with space for purchased wood. Results use sample scores for the
win and loss pages. Replay export checks the file written by the live session. Campaign tests cover scoring.

## First appearances

Run `node native/bastion/tools/frames.mjs first` on the bench card with the matching client staged.
Use `first --compact` to read the compact assets under `out/compact` in the same client.
Use `first shots/godot-native/BastionGodot` to run an assembled project containing its own engine and QA scripts.
Repeat on the new build with the same adapter, power profile and shader cache conditions.
A fresh process exercises a campaign, including real orders for the wave and quick save.
It returns to the menu, evicts an animation and checks its return in a second match.
The first run records loading stages in microseconds and the longest wait for motion among each group of units.
Opening troops and the first wave must animate immediately. Camp guards are presented one kind at a time.
The paused view presents casts, bosses, units, building previews, props, audio and a burst of death marks.
Loading may take 5.5 seconds in all. Every effect compiles its shader there, about 20 ms each, so that none of them
stops a battle. world/ahead.gd works out slow grains and shapes on other threads meanwhile.
The tour leaves the seven-scene baseline alone. The process timeout is 75 seconds after acquiring the GPU lock.

Every interval over 20 ms is printed with its frame, tick, script, refresh, asset work and current action.
An action names what was being tested. Background work or a delayed GPU stall can affect the same interval.
Compare `load` separately and exclude `fixture` when counting gameplay hitches.
In `samples.json` and `frames.json`, `runs[0].columns` names the values in each frame, starting at map selection.
Script time spans scene processing plus timed tour actions. Refresh includes snapshot updates and explicit troop
refreshes, so it can be zero on paused frames. Canvas, mesh, surface, draw and specialization are per-frame deltas.
File counts cover model and texture loaders, with worker reads charged on collection. They exclude audio, saves
and OS activity. Upload MB counts texture payloads submitted by these loaders, excluding driver overhead.
Stream bytes include progressive textures, eviction previews and the source size of distant meshes.
The cap is 6 MiB per frame even in headless mode.
The tour waits for full detail after the first appearance. Check both the first frame and the following frames.
Headless QA uses process boundaries for CPU diagnostics and cannot produce a GPU verdict.

## Frame runs

One uncapped 3840 × 2160 Ultra launch prepares seven snapshots. Each pass restores its snapshot, fixes the
camera, warms up for six simulation steps and measures the next 44 at 1×. The clock runs at 20 steps per second.
The three passes per scene take about a minute altogether, depending on load. The table gives tick boundaries.

| Scene | First | Last | View |
| --- | ---: | ---: | --- |
| ninth-wide | 434 | 478 | Densest part of the ninth wave at zoom 40 |
| ninth-close | 484 | 528 | Same battle 50 steps later at zoom 24 |
| twelve | 8 | 52 | First 12 effects from the review grid, cycling over the live mass battle |
| camp | 2414 | 2458 | Full horde faction around its hive at night |
| five | 24 | 68 | All five calamities strike |
| machines | 26 | 70 | Catapult and ballistas facing the attackers |
| awakened | 6 | 50 | Four equipped heroes from four seats |

Each run keeps raw samples, the log and snapshots in a unique `shots/frames/run-*` folder.
A valid run writes `frames.json`. Without options the baseline stays untouched.
`--save` also replaces `shots/frames/baseline.json`. Use either JSON file with `--against`.

Each column shows the median of three pass results. FPS divides complete intervals by elapsed time.
Frame P95 and P99 use nearest ranks in milliseconds. Main P95 covers scene processing through battle animation.
Simulation P95 uses worker microseconds per step including packing, divided evenly across steps in a packet
and reported in milliseconds. Draw calls and triangles are per-frame means. Video memory is peak MiB per pass.

Each pass contributes to the noise estimate. For each metric, take the greatest absolute deviation from its median.
Flag lower FPS or higher time only when the loss exceeds the sum of both runs' deviations.
Exit 0 means success, 1 marks slower scenes and 2 means no verdict. Invalid runs never replace a baseline.
Reasons include a headless renderer, paused or finished match, missed tick boundary, low population,
fewer than 60 frames, missing counters, or a changed adapter, snapshot, camera or population.
Both launchers wait up to ten minutes for `GPU_BENCH_LOCK` (default `shots/gpu-bench.lock`).
Timeout or lost ownership invalidates the run. Neither launcher removes another owner's lock.
