# Status

Read at the start of every session; update before finishing. Current state only — history is in `git log`.

## Now

The migration to this structure is done (no `lib/` or JS sources left); work now is optimisation and new content.

- **Stack**: npm workspaces, Vite 8 single-file builds (`dist/<game>.html`), TypeScript 7 (native tsc), Biome 2,
  Vitest 5, Playwright, knip, CI (check + 4 e2e jobs). three 0.187 WebGPURenderer + TSL only, no GLSL
  (`docs/notes/three.md`). Without a WebGPU adapter pages show 「需要最新版浏览器」; `#webgl` runs the WebGL 2 backend.
- **`npm run check`** (`scripts/check.ts`) runs every step in parallel and prints one line when all pass.
- **Size / shape rules** (Biome): functions ≤ 50 lines, files ≤ 300 lines (tests too), cognitive complexity ≤ 15,
  no import cycles, sorted imports. `scripts/docs.test.ts` checks file headers, CODEMAP and README coverage.
- **Packages**: `core` (loop, commands, events, SoA and packed stores with save / load, spatial hash, min-heap and
  bucket queue, rng, state hash, IndexedDB save slots), `input` (Pointer Events + action map, key labels for help),
  `procgeo` (incl. `branchGeos` bare trees, `bakeStatic` / `bakeRigid`, `smoothNormals`), `kit`, `figure` (bodies +
  GPU-posed `Crowd`, filled through `next` / `add()`), `brute` (boss model / rig), `sfx`, `rts` (`/sim`: flow field, A*,
  nearest open cell, `line4` / `eachDiscCell`; `/view`: ghost), `render` (renderer start-up, night stage, graded post,
  `autoQuality`, `runFrames`, `warmUp`, `release`, `InstanceCells`, `ModelInstances`, `setInstance` / `showInstances`,
  `Flames`, particles + `burst`, debris, shock rings, cracks, `groundPicker`, GPU texture baking `bakeTexture` /
  `bakeLayers` + tileable TSL noise), `devtools` (perf HUD, error overlay, Vite plugin, frame cost). No `ui` package yet
  (CLAUDE.md §3): the games' Preact HUDs share no component; extract one when a second game needs it.
- **bastion3d**: sim is strict TS without DOM / three (`tsconfig.sim.json`, checked); every change goes through
  `command()` (recorded log), sim emits events that `present.ts` turns into fx / sound / UI; numbers in `data/*.ts` (UI
  texts format them: `hud/describe.ts`); seeded rng streams, fixed 20 Hz step, `stateHash()`, replay from seed +
  commands; save / load (structured clone, IndexedDB, autosave on hide); views interpolate between steps (`loop.alpha`).
  HUD and menus are Preact (`src/hud/`). `#nodraw` runs the game without rendering.
- **boss**: TS modules on the shared packages (`brute`, `sfx`, `render`), Preact controls.
- **_template**: small coin game on the target stack (rules, replay and save / load tests, autosave on hide +
  「继续上一局」); `npm run new-game <name>` copies it.

## Rendering facts (bastion3d unless noted)

- Adaptive quality: median frame time of 30 frames steps down pixel ratio and `DETAIL` levels (shadow map, forest
  LOD distance, grass) at budget × 1.2, probes back up after 4 windows. `#perf` shows the perf HUD.
- Forest: `InstanceCells`, 40 m cells culled per pass, coarse far LOD, shadows from coarse proxies on a 64 m grid
  (`SHADOW_LAYER`), flat cards far away; one pine variant casts every pine's shadow.
- Buildings: `ModelInstances` (one InstancedMesh per model × material); triplanar surfaces are layers of one array
  texture (`SURF_MAT`, `mergeLayers`); one merged shadow proxy per model.
- Zombie crowds: three LODs (≈ 4.5k / 1.2k / 0.6k triangles), near ones cast with the 1.2k proxy (`CROWD_LOD`).
- Terrain (both games): procgeo `heightField`, spacing grows toward the horizon.
- Boss viewer: props merged with `bakeStatic`, rig with `bakeRigid`: 61 draw calls.
- Every game warms up its pipelines before the loop (`warmUp`): no compiles during play.
- Pipelines after load (software WebGL): bastion3d 57, boss viewer 37. Per-material numbers are uniforms, so
  materials of one kind share a program; load time is shader compile, JS is under 0.5 s of it.

## Numbers

Tested by the bastion3d smoke test (`budget › …`, 640 × 400, WebGL 2 backend), one page in this order:

| Scenario | Draw calls | Triangles | Budget |
|---|---|---|---|
| Opening view, full detail | 82 | 3.65 M | desktop |
| Opening view, cheapest step | 72 | 1.67 M | phone 150 / 3 M |
| + 60 buildings, 30 soldiers, 300 zombies, cheapest | 100 | 2.40 M | phone 150 / 3 M |
| + 3200 more zombies (≈ 3500), cheapest | 103 | 2.63 M | phone 150 / 3 M |

Sim (`npm run bench`, Node): siege with 3000 active zombies ≈ 0.90 ms per 20 Hz step (zombie separation ≈ 55 %:
~19 hash candidates per query at ~5 ns each; a 1 m cell or Float32 copies did not help); flow rebuild ≈ 1.6 ms
(bucket queue; ties broken by rule, so the field does not depend on queue order).
Budget ≤ 4 ms per step (`docs/rules/performance.md`). bastion3d allocates nothing measurable per frame
(`npm run alloc -- <game>`).

## Tests

- `npm run check`: Biome, tsc (+ sim tsconfigs), knip, Vitest (rules, replay, save / load, restart without
  leaks, quality, cells, effects, model parts, sound graph, input, boss director).
- Playwright 14 tests (~7 min; page errors, console errors and `THREE.*` warnings fail them): bastion3d smoke +
  siege + horde budget (≤ 80 pipelines at load, no more during play; boss too), no-WebGPU message, `#test-quick`,
  mouse + keyboard, touch, determinism, replay, save / load, GPU leak on restart; boss smoke; template smoke +
  autosave / continue.

## Next

1. Sim in a Worker: deferred until a step goes over budget (`docs/rules/architecture.md`, Workers).
2. Tune `DETAIL` levels on real phones; check the WebGPU backend on a real GPU (`#test`, `@perf`) — the cloud only
   runs the WebGL 2 backend.
3. Zombie crowd via TSL compute: deferred like the Worker; filling the crowd instances for 3500 zombies costs
   < 0.3 ms of JS per frame (CPU profile of the horde scenario: sim ≈ 3.8 ms, three's render ≈ 4.7 ms).

## Known issues / notes

- Tried and not adopted (slower or no gain; numbers in `git log`): a shared slideMove for zombies and soldiers (not
  inlined, 2–4 % slower step), a shared `cross()` in `smoothNormals` (+10 % indexed), incremental flow field,
  pair-once separation, 1 m hash cells, Float32 hash copies, minimap batching.
- Soldier orders: `astar` moves a target the soldier cannot reach to the nearest cell of its region
  (`createGridRegions`, relabelled on `LAYOUT.ver`), so no search runs to `maxIter` for nothing.
- Behaviour-preserving sim refactors: before changing, add a temporary test that dumps `stateHash()` every 100
  steps of a long scripted game (both difficulties, waves called early) to a file; diff it after the change. Keep it
  out of git (`.git/info/exclude`) and behind `test.skipIf(!process.env.GOLD)`, so `npm run check` stays fast.
- Playwright touch input via CDP: Chrome drops the click of a tap that follows a drag within milliseconds; the
  test helpers pause 500 ms after a drag. Tests run serially: parallel SwiftShader browsers time out in CI.
- Cloud sessions: no GPU (SwiftShader, slow). Headless Chromium has `navigator.gpu` but `requestAdapter()` is
  null: open games with `#webgl`. Run Playwright with the preinstalled browser:
  `PW_CHROMIUM=/opt/pw-browsers/chromium npx playwright test games/bastion3d --trace off` (one test: `-g touch`).
  Google Fonts are blocked; tests stub them.
- three keys a mesh's lights by its `LightsNode`, whose hash changes when another material type first builds. An
  object first drawn mid-game can make others re-key and rebuild (one crowd vertex program recompiles once).
  Not fixable here; `warmUp` keeps it to one compile, and the pipeline e2e allows releases but no net growth.
- CI (Chromium headless shell 159) stalls in the budget e2e in about 4 of 10 attempts, always on the first frame
  after the siege is built: the page stops answering, no page error, and closing the browser needs SIGKILL. Both
  attempts fail in about 1 run in 4. Not reproduced locally (Chrome 158). The sim is ruled out (1500 seeds in
  Node). A timeout prints the page's JS stack (`expectInBudget`): a script loop shows where it spins, "none"
  means the main thread is blocked outside JS (software GPU). Read the next failure's log before changing more.
