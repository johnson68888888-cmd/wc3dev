# Large battles

Run from the repository root. `npm run stress:siege -- --help` lists the switches. The simulation builds from source.
The WebGPU pass opens the last production page, so run `npm run build` after any change and before using `--gpu`.
Run one benchmark at a time. Compare the same machine, camera, quality, speed, sound and deputy settings.

## Simulation

```sh
npm run stress:siege -- --case plain,army,shots,die,common,mech,arcane,breach --hold --reserves --replay
npm run stress:siege -- --case breach --troops 4000 --enemies 16000 --rows 7 --deputy \
  --steps 6200 --rounds 1 --hold --reserves --replay
```

Each preset starts from a packed 512 m map. `plain`, `army`, `shots` and `die` isolate the horde, boosted soldiers,
missiles and deaths. The others include the five calamities. `bare` removes the batteries. `common`, `mech` and
`arcane` isolate one tower family. `mixed` combines all three. `crossfire` adds hostile forts. `screen` spreads
the formation to fit above the HUD. `breach` combines crossfire and the wide layout. `armies` increases the
defenders to 10,000. The report records actual active counts, clips, guns, spells, contacts and kills.

The cost per step covers combat with the selected stress rules. `--hold` replenishes surviving troops, buildings and
calamities. `--reserves` replaces lost attackers as slots become free. Corpses still occupy slots. A 20 Hz simulation
has 50 ms per step at normal speed. Check the tail and count late steps as well as the mean. The standard 3000 enemy
benchmark has a tighter budget in `docs/rules/performance.md`.

`--replay` also saves the first round halfway, loads it and compares the remaining battle against uninterrupted
play, including event counts and the final hash. Saves, hashing and this extra run are outside the timed sample.
The browser command log tests live in `e2e/determinism-battle-worker.spec.ts`.

## Presentation

```sh
npm run stress:siege -- --case breach --troops 4000 --rows 4 --gpu --audit --orders --sound --json shots/siege/a.json
npm run stress:siege -- --case armies --gpu --deputy --sound --steps 30 --rounds 1 --json shots/siege/b.json
```

The browser starts from the same packed state. Attrition proceeds normally even when the CPU test uses reserves.
The default 16:9 viewport and 180 m camera check every requested attacker, soldier, selection ring and soldier
health bar at the opening of a wide layout. Counts describe submitted geometry in the field. One body can still
occlude another. Smaller camera distances deliberately show only part of the battle.

The report separates opening frames from sustained frame time. Check actual speed and completed steps against
requested steps. Hit stops affect the requested clock. The timeline includes the active population, queue length,
draws, triangle count, worker timing and culling status. `--sound` counts started audio sources.
`--audit` compares GPU instances against the CPU path and checks terrain coverage at several camera distances.
`--orders` starts separate trials for live handoff, large selections, group moves and paused file capture. Compare
`--thread main` with `--thread worker` or `--cull cpu` with `--cull gpu` by changing one switch per run.

Each JSON report shares its folder with start and combat screenshots. Choose a different folder per comparison
to retain both sets. The default output is `shots/siege/report.json`.

## Frame costs

```sh
npm run stress:siege -- --profile --case armies --deputy --sound --steps 22 --rounds 1 \
  --hold --reserves --seconds 16 --json shots/army-live/run.json
npm run stress:siege -- --profile --case breach --enemies 16000 --troops 4000 --rows 7 --deputy --sound \
  --steps 22 --rounds 1 --hold --reserves --seconds 16 --json shots/breach-live/run.json
```

`--profile` enables the WebGPU test and writes `<case>-frames.csv` beside the report. It needs a real device
with timestamp queries. Readback happens after sampling. Missing markers or a mismatched frame count fail the run.
Times are milliseconds. The three timelines overlap. Do not add them or subtract CPU time from frame intervals.

- `at` is the end of the game callback, `step` the displayed step and `intervalMs` the time between callbacks.
  `mainMs` covers the animation loop and delivery of worker replies since the previous callback. `armyMs` is
  inside the loop. It includes the regular body pass (`soldierMs`, poses, health bars and instance data),
  guest units and effects from all four domains (`guestMs`), rings (`ringMs`), garrison, markers and final uploads.
- `workerMs` splits actual turn handlers across those same intervals using the two performance time origins.
  `battleMs` ends after the picture is posted. `checkpointMs` covers the separate snapshot that follows.
  The report also lists complete turn and checkpoint durations. With local simulation the worker columns are zero.
- `gpuMs` sums timestamped render and compute passes. It excludes standalone copies, idle gaps, compositing and
  display latency. `draws` and `computes` count passes. Each clock measures elapsed work including preemption.

Repeat with `--hide-soldiers` and a separate output directory. This diagnostic hides the instanced soldier and
equipment groups, including their shadow proxies. It keeps simulation, CPU pose work, selection and bars. Check
`control.visible` for the remaining individual rigs. `culled` counts actual rejected soldier spheres. `planes`
times a separate repeat of the xz plane tests on the final paused formation, including iteration. Use these
measurements to separate work that visibility checks could save from drawing units that are actually in view.
