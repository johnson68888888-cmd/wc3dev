# Status

Read at the start of every session; update before finishing.

## Now

- Migration steps 1–2 done: npm workspaces, Vite 8 single-file builds (`dist/bastion3d.html`, `dist/boss.html`),
  TypeScript 7, Biome 2, Vitest 5, Playwright, CI; `lib/*` → `packages/*`; three 0.187 (`docs/notes/three.md`);
  `packages/input` (Pointer Events + action map, `data/bindings.ts`).
- Migration step 3 done for bastion3d (sim / render split):
  - The sim is strict TS with no DOM / three: `grid`, `flow`, `zombies` + `zombie-step`, `units` + `unit-step`,
    `buildings` + `building-step`, `upgrade`, `repair`, `projectiles`, `boss`, `waves`, `game`, `sim`.
    `tsconfig.sim.json` (part of `npm run check`) proves it compiles without DOM / three types.
  - Every state change goes through `command()` (`commands.ts`, recorded log); the sim emits events (`events.ts`)
    that `present.ts` turns into fx / sound / UI. Views redraw on `LAYOUT` version bumps.
  - Numbers in `data/*.ts` (buildings, units, zombies, boss, waves / economy in `data/game.ts`).
  - Determinism: seeded rng streams (`sim-rng.ts`), fixed 20 Hz step, `stateHash()`; replay from seed + command log.
  - Save / load: structured-clone snapshot (`save.ts`, version 2), IndexedDB slot, K / L, autosave on hide,
    menu offers to continue.
  - Views interpolate zombies, soldiers and the boss between the previous and the current step (`px` / `pz` /
    `pyaw` / `pph`, `loop.alpha`); timers lag by the same amount; arrows extrapolate so they land with the hit.
  - `#nodraw` hash mode runs the full game without `post.render()` (fast e2e in the cloud).
- Every package under `packages/` is strict TS split into feature files (`core`, `input`, `procgeo`, `kit`,
  `figure`, `rts`, `devtools`); `boss/` uses `core` / `procgeo` instead of inline copies. Model refactors are
  checked with a geometry fingerprint (hash of every zombie / unit / boss / building / wall geometry, before vs after).
- Migration step 4 (render part) done for bastion3d: WebGPURenderer + TSL everywhere, no GLSL left in the repo
  (`packages/rts` ghost too). The whole game is strict TS. Shared TSL helpers live in `packages/render` (renderer
  start-up, noise, bump, sstep). Old `util.js` / `fx.js` / `world.js` / `bake.js` / `render.js` were split into
  feature files: `render` / `camera` / `sky` / `ground` / `splat` / `site` / `trees` / `tree-geo` / `grass`,
  `bake` + `bake-*` patterns, `surf-mat` / `tri-mat` / `materials`, `crowd-mat`, `particles` / `fx` / `bars`,
  `sound`, `env` / `uniforms`. Without a WebGPU adapter the page shows 「需要最新版浏览器」; `#webgl` (and the test
  hashes) run the WebGPU renderer on its WebGL 2 backend. Noise is MaterialX gradient noise now, so splat / grass
  patches moved a little compared with the GLSL version.
- Migration step 5 done for bastion3d: HUD, menu and end screen are Preact components in `src/hud/` (signals in
  `hud/state.ts`; live parts re-render on a 0.15 s `tick`, the placement tooltip / confirm bar only on change);
  no `innerHTML` left. The minimap is `minimap.ts`.
- `games/_template` (step 6): small coin game with the target stack — sim / commands / events in TS (no DOM),
  WebGPURenderer + TSL view, Preact HUD, `@wc3dev/input`. `npm run new-game <name>` copies it. Every
  `games/*/tsconfig.sim.json` is type-checked by `npm run check` (`scripts/tsc-sims.ts`).
- `games/boss` (step 6) ported from one inline WebGL / GLSL page to TS modules on WebGPURenderer + TSL: the boss
  model and rig are `packages/brute`, sound is `packages/sfx`, night stage (scene, fog, moon / key lights, sky),
  particles / flame / shock / surface materials / slam cracks / graded post are `packages/render` (shared with
  bastion3d; each game's lighting numbers are its `STAGE` data table); controls are Preact.
- Effects shared by both games (`packages/render`): `pointPools` (particle pools from one table: `data/fx.ts`),
  `Debris` (tumbling chunks), `ShockRings` (ground rings), `Flames`; idle pools and debris hide (no draw call).
- Size limits are enforced by Biome: functions ≤ 50 lines, files ≤ 300 lines (tests and e2e specs included),
  cognitive complexity ≤ 15 per function (`noExcessiveCognitiveComplexity`).
  Import cycles fail the check too (`noImportCycles`); bastion3d's sim state moved to leaf modules for it.
  Imports are sorted by Biome (`organizeImports`; side-effect imports keep their place and split the sort).
- Grid pathfinding is shared: `@wc3dev/rts/sim` (flow field, A*, nearest open cell; no three); bastion3d's
  `flow.ts` only supplies its cell rules (computeFlow 14 → 3.4 ms: the rules are cached into typed arrays per pass;
  A* 0.97 → 0.50 ms per query; Node).
- Dead code is checked by knip in `npm run check`: unused files, exports (package entry points are the public API)
  and dependencies fail the check.
- Adaptive quality: every game drives `autoQuality` (`packages/render/quality.ts`): the median frame interval
  of 30 frames steps down one ladder (pixel ratios above 1, then the game's `DETAIL` levels — shadow map 4096 →
  1024, forest LOD distance × 0.5, half the grass tufts — alternating with ratios 1 … 0.6) when over budget × 1.2
  and probes back up after 4 windows at the refresh rate; a level that fails again is banned for twice as long.
  `#perf` shows the devtools perf HUD (fps, frame ms, sim / cpu-render spans, draw calls, triangles, pixel ratio).
- Forest in bastion3d is `InstanceCells` (`packages/render/cells.ts`): 40 m cells culled per pass, a coarse far LOD
  (foliage only: trunks hidden under the crowns) by distance to the cell rectangle (`data/view.ts`); shadows are
  cast only by coarse proxies on a separate 64 m grid on `SHADOW_LAYER`. Each cell is culled by its box against
  the one pass that draws it (main camera, or the moon's `stage.shadowFrustum()`; three's own per-mesh sphere test
  is loose for flat 64 m cells). Shadow proxies switch to flat cards (half the triangles) beyond the visible far-LOD
  distance (dead trees also drop their twigs; pines keep every other branch card, twice as wide). Start view: 36.6 M → 4.1 M triangles per frame (main + shadow),
  118 draw calls (127 before building shadow proxies); lowest detail level 2.4 M, 108 calls (phone budget: 3 M,
  150). One pine variant casts every pine's shadow and draws every far pine (scaled to each variant's height; detailed
  variants are `variant` parts of the same `InstanceCells`): half the shadow and far cell sets,
  so the cells shrank from 64 m to 40 m (tighter culling) for about the same draw calls. The sparse dead trees
  cast from 60 m shadow cells (`FOREST.deadShadowCell`): 7 fewer draws at the cheapest step for +18 k triangles.
- Draw-call / triangle budget is tested: every game's smoke test opens it with `#perf` and checks the desktop
  budget (`expectInBudget`, `e2e-utils.ts`); bastion3d also pins its cheapest quality step (`scale.pin`) and checks
  the phone budget (`PHONE_BUDGET`). Boss viewer: arena props are merged with `bakeStatic` and the boss rig with
  `bakeRigid` (procgeo: one skinned mesh per material, each part bound to its joint), 475 → 171 → 61 calls; its
  smoke test checks the phone budget at full detail. The bastion3d boss uses the same rig.
- Buildings in bastion3d are `ModelInstances` (packages/render): one InstancedMesh per (model, material), slots
  added / removed as buildings come and go, anchor groups keep position, turret and flames; each model's shadow is
  one merged proxy on `SHADOW_LAYER` (`shadowLayer`). All triplanar surfaces of a model are one part: the eight
  surface patterns are layers of one array texture pair and `SURF_MAT` picks the layer per vertex (`mergeLayers`);
  iron fittings, lit windows and burlap are more layers (metalness / emissive / tint per layer; banners are
  two-sided geometry, so the cloth layer needs no double-sided material).
  Flames (bastion3d buildings, boss torches) are one `Flames` instanced batch. A base of 60 buildings with 30
  soldiers and 300 zombies, full detail: 777 → 221 → 192 → 144 → 139 draw calls, 5.0 M → 4.46 M triangles; at the
  cheapest step 209 → 179 → 129 → 128 → 124 → 117 → 110 → 103 → 100 calls, 3.07 M → 2.40 M triangles (phone budget 150 / 3 M); no late pipelines.
  Triangle steps at the cheapest level: forest shadow cells 64 → 40 m with one pine shadow variant (3.07 → 2.84 M),
  terrain grid (2.74 M), grass thinning (2.67 M), distant pine shadow cards (2.33 M); 32 → 40 m main forest cells
  then traded 0.11 M back for 8 fewer calls. Idle particle pools and debris hide (no draw call until the next burst).
- Terrain in both games is a procgeo `heightField`: fine grid over the play area, spacing growing towards the
  horizon (`GROUND` tables). bastion3d ground 180 k → 78 k triangles, boss 205 k → 68 k.
- Zombie crowds have three LODs (`figure` `lod` 0 / 1 / 2: about 4.5k / 1.2k / 0.6k triangles): detailed and
  shadow-casting within 34 m, coarsest beyond 70 m, both radii × the detail level's `lod` (`CROWD_LOD`). Near
  zombies cast with the 1.2k geometry (`Crowd` `shadow` proxy on `SHADOW_LAYER` sharing the instance buffers).
  `Crowd` and the GPU posing (`crowdPosition`) live in packages/figure; the game supplies gaits and skin shading.
  3544 zombies around the start view: full detail 128 calls / 5.8 M → 5.11 M → 4.71 M triangles; cheapest step
  112 calls, 4.13 M → 2.84 M → 2.43 M (phone budget 3 M).
- Tests: `npm run check` green (59 files, 238 tests: rules, replay, save / load, restart without leaks, quality, cells,
  effects, model parts, sound graph, boss director); Playwright 13/13 (bastion3d: smoke + siege budget on one page, no-WebGPU message, `#test-quick`, mouse+keyboard,
  touch, determinism, replay, save / load, restart leak; boss and template smoke; about 7 min).
- Every game runs its loop with `runFrames` (packages/render): clamped dt, quality / perf feeds, and after the first
  frame `window.__ready` (e2e `openGame` waits for it) and the loading fade.
- Every game draws one warm-up frame (`warmUp`, packages/render) before its loop: no shader / pipeline compiles
  during play (bastion3d compiled 19 pipelines at start / first wave before, boss 2 at the first slam).
- GPU resource lifetime is tested (`e2e/leak.spec.ts`): rounds with buildings, soldiers and zombies, then restart;
  `renderer.info.memory` must not grow. Fixed: a new flame geometry per fire, per-mesh uniform buffers of removed
  building models (`release`). Flame lights are a fixed pool of 4 (no shader recompiles when fires start).
- Per-frame JS allocation: `npm run alloc -- <game>` (heap sampling); bastion3d game code allocates nothing measurable.
- Perf: `npm run bench` — siege with 3000 active zombies costs about 1.25 ms per 20 Hz sim step in Node
  (≈ 25 ms of sim per game second; zombie steering ≈ 90 %); a full flow-field rebuild on that base ≈ 3 ms. Budget: ≤ 4 ms per step (`docs/rules/performance.md`).

## Next

1. Sim in a Worker: deferred. Measured with 3500 zombies in `#nodraw` (CPU profile): the main thread is ~94 %
   idle, sim + view JS ≈ 6 % of a core; a Worker would add snapshot copies for little gain. Revisit if a game's
   sim step goes over budget (`npm run bench`).
2. Rest of step 4: zombie crowd via compute; tune `DETAIL` levels (bloom, shadow distance) on real phones.
   Check the WebGPU backend on a real GPU (`#test` @perf); the cloud only runs the WebGL 2 backend.
3. Draw calls: a 60-building base with 300 zombies at the cheapest step: 100 calls / 2.40 M (phone 150 / 3 M).
   Banner cloth and burlap are `SURF_MAT` layers now (a baked woven `cloth` pattern, tinted per layer).
   The bastion3d smoke test keeps this base scenario within the phone budget (`budget › … under siege …`); the 3500-zombie
   siege numbers are still from an ad-hoc script.

## Known issues / notes

- Behaviour-preserving sim refactors: before changing, add a temporary test that dumps `stateHash()` every 100
  steps of a long scripted game (both difficulties, waves called early) to a file; diff it after the change.
- Playwright touch input via CDP: Chrome drops the click of a tap that follows a drag within milliseconds; the
  test helpers pause 500 ms after a drag. Tests run serially: parallel SwiftShader browsers time out in CI.
- Cloud sessions: no GPU (SwiftShader, slow). Headless Chromium has `navigator.gpu` but `requestAdapter()` is
  null: open WebGPU games with `#webgl` (WebGPURenderer `forceWebGL`) to smoke-test them (`docs/notes/three.md`).
  Run Playwright with the preinstalled browser:
  `PW_CHROMIUM=/opt/pw-browsers/chromium npx playwright test games/bastion3d --trace off`
  (one test: `-g touch`). Google Fonts are blocked; tests stub them.
