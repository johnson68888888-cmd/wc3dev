# Performance rules

Read before working on rendering, hot paths or anything performance-related.

## Budgets

PC only (no phone or tablet target). The second column is the cheapest quality step, so a weak integrated GPU can
still play.

| | Desktop (integrated GPU) | Cheapest quality step |
|---|---|---|
| Frame rate | 60 fps | — |
| Main-thread JS per frame | ≤ 6 ms | — |
| Sim per step (20 Hz) | ≤ 4 ms | — |
| Draw calls | ≤ 300 | ≤ 150 |
| Triangles per frame (all passes) | ≤ 10 M | ≤ 3 M |
| JS allocation per frame | ≈ 0 (no periodic GC in the profile) | same |
| Click start to playing (user's PC): at once / after 8 s at the menu | ≤ 6 s (first start 10 s) / ≤ 1 s | — |

A game with a scale target states it in its design doc and has a matching `@perf` test (bastion3d: 3000 zombies
sieging the camp within budget; `smoke.spec.ts`).

## Hot paths (per frame / per step)

- No allocation: no new objects, arrays, closures or strings; no `map/filter/forEach`, spread, or destructured
  returns. Plain `for` loops, preallocated buffers, module-level scratch vectors, scratch objects kept in an array
  and reused by index.
- No O(n²): range queries via `core` spatial hash / grid; many units share flow fields instead of per-unit A*.
- No recomputation: update on change (dirty flags / events); split heavy work across frames or move it to a Worker.
- Modern iterator helpers etc. are for non-hot code only.
- Doubles passed to a call V8 does not inline are boxed (one heap number each), and so are doubles returned from one:
  pass indices (`nearestSoldier(i)` reads `Z.x[i]` itself) or a typed array (grid `SLIDE`). One more call in
  bastion3d's zombie `move` (a shared slide helper) made a siege step allocate 36–90 KB, so that slide stays inline.
  Seeded draws (`SR.x()`) return a double too, so per-entity per-step jitter is hashed in place (zombie `rethink`).
- Grid searches: Dijkstra with step costs ≥ 1 uses the kernels' bucket queue (O(1) push / pop, not a heap,
  `packages/kernels/rust/src/buckets.rs`); before an A* to a target that may be cut off, check `createGridRegions`
  ids, so no search runs to its limit.
- A filter that keeps a minority of items in a tight loop writes every item and advances its count by the test
  (`n += +!(d2 > rr)`, core spatial-hash scan): a branch there mispredicts, and dropping it cut bastion3d's siege
  step by 16 %.
- Tight loops read typed arrays, not callbacks: cache per-cell rules into arrays (`createFlowField` does, 4×
  faster) and re-read only the cells that changed (bastion3d `flow.ts` diffs its buildings and takes felled tree
  cells from `fellTree`; a missed cell strands zombies), and bind imported tables to locals first (each access to an
  imported binding is checked). Enum-like `as const` objects read per entity likewise: `const { dying: DYING } =
  ZSTATE` at module level (property loads cost bastion3d's zombie step ≈ 3 %).
- Work a kernel can do for every entity at once goes to it in one call per step (`packages/kernels`; a call per entity
  eats the gain: bastion3d's zombie overlaps, 0.67 → 0.49 ms a siege step). Create kernels only while a map loads:
  it may grow the wasm memory, which empties every array taken from it (a kernel made mid-game emptied the flow
  field). A changed sim step must leave `stateHash` the same over long runs.
- A running sum over a large array keeps the sum in a local and skips stretches known to be empty (core spatial-hash
  build: 50 → 20 µs on the largest map).

## Rendering

- Point lights run in one shader loop over the lit ones in view (`packages/render/src/point-lights.ts`, set by the
  renderer start-up); three's own way writes the whole lighting code per light into every lit shader, lit or not
  (bastion3d: 1.3 of 5 ms a frame, a third of the WGSL). Give each a range, at most 32 lit in view, no shadow. Pool them
  and move them to where they matter (`FlashLights` for flashes; `flames.ts`: nearest flames).
- Cull shadow casters twice: against the shadow box and against `casterFrustum` (what can shade the view), in cells of
  ~27 m. The forest in 80 m cells, culled by the box alone, cost 0.8 of 3.8 ms a frame. `levelSize` keeps detail levels
  switching in their old squares, so finer culling does not change the picture.
- A draw call costs script time, not GPU time: ~40 µs each at a 4x slower CPU. Far cells draw together in `farSize`
  squares of `InstanceCells`; judge such work with `npm run gpu-perf -- --uncapped --slow-cpu 4`, a fast CPU hides it.
- What covers the screen draws last: the ground has `renderOrder` 1, the sky 2 (its dome at the camera's far plane, so
  no hill is behind it). Drawn first, both shaded every pixel that something else then covered: 2 of 7.6 ms of GPU time
  at 4K. Judge pixel cost with `npm run gpu-perf -- --uncapped --size 3840x2160`.
- Every other light (directional, spot, hemisphere, shadowed) stays in the scene, dimmed to 0 when free: adding,
  removing, showing or hiding one recompiles every lit material.
- Repeated objects: InstancedMesh / BatchedMesh. Merge static geometry. Share materials from the material library;
  never clone per instance.
- Large-scale animation and particles on the GPU (TSL compute + storage buffers); CPU uploads only what changed.
- Instance lists refilled per frame: `setInstance` writes the matrix in place, `showInstances(mesh, n)` draws and
  uploads only the first n (`uploadFirst` for other instanced attributes); no scratch Object3D + `setMatrixAt`.
  It hides the mesh at n = 0: three still issues a draw (and shadow draw) for `count = 0`, so start empty meshes with
  `showInstances(mesh, 0)`, not `mesh.count = 0`.
- Never `setUsage(DynamicDrawUsage)`: three then uploads the whole attribute in every frame it is drawn, changed or not.
  Give constant `uniformArray` tables `.setGroup(renderGroup)`: in the default group they are sent again per object.
- Pools of short-lived items (particles, debris, shock rings) keep live rows packed at the front (a dead row takes
  the last one) and draw / upload only those; slots written now and then (decals, a moved building) upload one item
  each (`uploadItem`), not the whole buffer.
- Pools of models kept ready (hero slots, rigs, instanced kinds with no copies) stay hidden (`visible = false`): the
  stage's matrix pass skips hidden subtrees (`skipHiddenMatrices`). Before reading a hidden object's `matrixWorld`,
  call `updateWorldMatrix` on it.
- Frustum culling + LOD; lower animation update rate for distant units.
- Adaptive quality: `autoQuality` (packages/render) steps along one ladder from the median frame interval: pixel
  ratios above 1 first, then game detail levels (`DETAIL` in data: shadow map size, LOD distance) alternating with
  lower ratios. Every game wires it with `remember: '<game>.quality'`, so a slow device does not stutter down the
  whole ladder on every visit. A performance control, not a compatibility fallback.
- `warmUp(scene, () => post.render())` (packages/render) before the frame loop: one frame with every object shown
  and unculled compiles all pipelines (main, shadow, post) behind the loading screen, so first appearances don't
  stutter. Wrap the same draw in `compileAhead` first: pipelines compile in parallel, in slices that
  leave a menu smooth (bastion3d `app/prepare.ts`; `docs/notes/three.md`). `expectPipelines` (e2e-utils) counts
  pipelines compiled after load: none allowed (bastion3d: 19 late pipelines → 0; boss arrival 10 → 0).
- Per-material numbers (colours, noise scale, bump, layer index) are uniforms (`uniform(x)`, `uRgb([r, g, b])`), not
  constants in the node graph: materials of one kind then share a shader program, so fewer compiles at load (boss
  viewer: 52 → 43 pipelines). Constants only where they change the structure (`kind` branches, features).
- **One node graph per kind of material.** three keys shaders by node identity: the same graph built again per material
  generates the same shader again (10–30 ms each). Build it once, hand it to each material with `shareGraph`, and read
  what differs (textures, numbers) with `perMaterial` (bastion3d: 267 builds → 106, loading 1.2 s shorter). Values
  of materials that get `clone()`d are plain numbers in `userData`. `glowFamily` / `spellFamily` share by the input
  nodes: pass the same `t` and `seed` nodes, not new ones per pool (45 repeated builds → 0).
- The joint count of a skinned model is in its shader: pad every GLB rig to `RIG_JOINTS` (bastion3d:
  `heroes/rig-pad.ts`), or each count costs its own colour and shadow pipeline (81 → 79 after load, limit 81).
- The vertex layout and the culled side are in the pipeline too: field creatures store their normals like the heroes
  (`caldera/rig-layout.ts`) and share the depth and shadow pipelines, and a mesh drawn alone uses the instanced shader
  of its kind with one instance (the placement ghost); together with one uniform-driven glow mask: 85 → 80.
- The blend mode is part of a pipeline: a shader used both additive and normal compiles twice. `oneBlend`
  (packages/render) draws both with one premultiplied blend, a uniform telling them apart (particle pools, shock rings;
  with the two layers of the wyrm's breath in one shader: 83 → 80 after load, the same picture).
- A bake repeated per map keeps its material (`bakeMaterial`) and changes uniforms: a new material compiles its shader
  again (bastion3d splat map: 9 s → 0 per new map in software GL, where CI timed out).
- At most 16 sampled textures per shader stage (WebGPU's default limit; shadow and environment maps count): a material
  over it does not draw on such devices. Many layers of one size go in one array texture (`bakeLayers`). The smoke
  test checks every material (`expectSampledTextures`); bastion3d's ground samples 13.
- Model textures ship as KTX2 and load through `modelLoader` only (its workers unpack them): BC7 on the GPU (a 2K map
  with mips 5.6 MB, 22 MB as RGBA8), the page's copy dropped after the upload. New GLBs go through `tools/ktx2.mjs`
  (`scripts/art.test.ts` checks).

## Loading

The launcher readies the world in the background (bastion3d `app/prepare.ts`), so a match starts at once after a few
seconds at the menu. To keep it so:

- **Run `npm run loadtime` before merging** a change to shaders, materials, models, lights, startup code or the three /
  Vite version. Over a limit is a bug: fix it. Raise `LIMIT` (`scripts/loadtime.ts`) only for content that needs it,
  with before / after numbers in the commit. Keep the PC idle meanwhile: builds and tests slow it down.
- A new model or effect a match can show is loaded and in the scene before `compileAhead` in `prepare.ts`. One added
  later compiles in play (`late`) and stutters. Models loaded on demand (the horde's) call `markLate`: they enter the
  frames one after another (`LATE_MS` a frame for their shader code) and show once `compileLate` has built them in the
  background. `LATE.waited` still growing: more to come. What builds the objects themselves yields too: one body, nest
  or effect layer a frame (`calamity/match-view.ts`), not 0.5 s in one. Their lamps go through `borrowFirelight`.
- `graphs` or `shaders` over the limit: materials of one kind each build their own graph (`shareGraph`), or something
  compiles twice. A stand-in mesh needs its final attributes and a material its final nodes before the first compile.
- `single` over the limit: pipelines skip the parallel path. Each holds the GPU process, the menu and every request
  behind it (the sky's reflection filter alone: 550 ms); bakes and one-off passes go through `compileAhead` too. `wgsl`
  over the limit: a TSL helper repeats a heavy call (write it as `Loop`, `docs/notes/three.md`) or a material has
  constants where uniforms belong.
- `menu` over the limit: long work behind the launcher. Split it with `loadTick`, which yields only while loading;
  many pieces of a few ms (one per model) each await `menuTurn` first.
- Order: the model workers and every model file start first, before the renderer (a worker only starts once the main
  thread is free). Geometry of all files comes before any texture; shaders that need no model compile meanwhile
  (`app/shaders-early.ts`), the slowest of the rest first. Nothing waits for a texture to build a material.
- A waiting player gets only what the first picture shows (`render/texture-queue.ts`): textures of shown objects. The
  rest follow during play, `LOAD.frameMB` a frame, once the opening frames have settled. Whoever loads models of its
  own passes `textureTurn` as its turn.
- `compileShaders` readies one object per pipeline (`kinds` in `compileAhead`); the others send their vertices when they
  are first drawn. Work nobody sees yet waits too: a landmark's name is cut when it first shows.
- Shaders that differ only in three's variable numbers count as one (`plainNames`, @wc3dev/render). One kind of model
  keeps one graph and one vertex layout: all buildings share one (`building-finish.ts`), a model without a light map
  gets a white one (`lightMap(material)` tells them apart), a creature's untextured part `blankMaps`, a batch without
  tints `whiteCopies` (or `tint` in `ModelInstances`), and weights of 0 and 1 pick a branch where `select` would
  write both sides' code out again.
- Post nodes used by several variants are set up once (`withAo`): a second set-up throws the pipeline away.
- Pictures go through `fillPicture`: an `<img>` is decoded on the main thread at its upload, 15–20 ms each.
- On the main thread: no fetch or parse of model files, no `getX` / `applyMatrix4` per vertex (`worldGeometry`,
  `floatAttribute`), no await of one model after another at module level.
- Compare two builds run in turn (`npm run loadtime -- <old.html> <new.html>`): the PC's speed drifts 10–20 % within
  minutes. Keep the browser's sandbox on: without it the driver uses a shader cache no player has.
- Measured, no gain: more than 4 texture workers (they take cores from the shaders), uploads held until the end. Nor in
  the total, which the main thread and the shaders set: sending only the textures in view at the start, no GPU texture
  until its blocks are here, mounting the HUD before the shaders. The first frame of a match waits 0.3 s for the
  browser to compile its own shaders for the HUD's panels; earlier, they hold up the game's own instead.
- The desktop client's models come through shared memory (`render/shell-files.ts`, `src-tauri/src/shared_file.rs`):
  WebView2 reads a response to the page's own `fetch` at 86 MB/s, whatever the number of requests or the exe's
  compression. Any new file of more than a few MB that the page reads goes through `MODEL_SOURCE.lend` too.
- A faction that reads its own models when a match has it stays out of the common list (`render/gltf.test.ts`).
- Model files are unpacked in their worker (`glb-split.ts`), and their skin weights are stored summing to 1
  (`render/weights.test.ts`): the page neither decodes nor normalises them.
- Long steps behind the launcher go one by one through `menuTurn` (`inTurns`, `drawParts`): a waiting player's load
  runs them through.
- Whoever builds a model does not wait for its textures: `texturesLater(files.done())` (`render/textures-later.ts`), and
  `prepare.ts` waits for them all once, at the end.
- Effects without a model (families of heroes and bosses) compile first, beside the buildings (`drawOnly(scene)`). It
  skips stand-ins without vertices, or a shader nobody uses compiles.
- The game never imports from `src/dev/` (`dev/lab-apart.test.ts`): an awaited lab module cost every start up to 1 s and
  105 MB of files.
- Instances start with `bareInstances` and are written whole; three's `InstancedMesh` fills identity matrices first.
- Keep models, sounds and pictures out of the HTML (`?url`; `BESIDE` in `vite.config.ts`): the page is parsed on every
  start (28.7 → 7.9 MB).

## Measuring

- `devtools` perf HUD (`#perf` in the URL hash): fps, frame time (max), named spans (sim / cpu render), draw calls,
  triangles, pixel ratio. `sim` is scaled to a 60 fps frame: a GPU-bound frame catches up several steps.
- Every game's smoke test opens it with `#perf` and checks the desktop draw-call / triangle budget
  (`expectInBudget` in `e2e-utils.ts`; runs in the cloud too, counts don't need a GPU). Games with detail levels
  also pin the cheapest quality step (`scale.pin(scale.quality.count - 1)`) and check `LOW_BUDGET`.
- JS allocation per frame: `npm run alloc -- <game> [--setup '<js>']` (heap sampling on an unminified build;
  `IDLE_EXTERNAL` is GPU buffer uploads, the rest is JS; collected garbage included); `--cpu` lists self time per
  function instead (software GL draws a frame in seconds, so in the cloud only the JS rows mean anything).
  - Software GL's frame rate keeps even per-entity view code (bastion3d `zDraw`) in Maglev (`--js-flags=--trace-opt`),
    which boxes more: cloud per-frame rows are upper bounds. A few hundred bytes per frame from lukewarm code (a loop
    over a few items) are harmless; fix per-entity loops.
  - Rows inside three (uniform binding, attribute updates, a light cache key rebuilt per draw call) scale with draw
    calls, not entities.
  - A row marked "deoptimized while sampling" is warm-up churn (new code paths, e.g. the first deaths of a fresh
    horde): sample later with `--warm`.
- JS allocation per sim step: `npm run alloc:sim -- <module.ts> <setup> <step>` (bundles with Vite, as Vitest's module
  transform changes inlining). Inlining depends on the whole caller chain's budget and on JIT timing, so the same
  code can allocate 6 KB in one run and 90 KB in the next: compare over many runs, not once.
- Real GPU: `PERF=1 npx playwright test -g 'performance checks pass'` and `npm run gpu-perf` use the `realGPU`
  launch preset (`scripts/browser.ts`; Vulkan, needs a served page, not about:blank); a fallback adapter fails the test.
  `npm run gpu-perf -- --uncapped` shows what a frame costs instead of the display's 16.7 ms; `--zombies 0` the
  opening view alone, `--off shadow,lights` a frame without them.
  Use `npm run gpu-perf -- --uncapped --size 1920x1080,3840x2160 --steps 0` for two resolutions in one browser.
  Each size starts a new match and waits for fresh HUD samples. Use separate invocations to compare cold starts.
  A requested horde above the build's capacity fails the run.
- Load time of the desktop client: `npm run loadtime:client` (≈ 2.5 minutes, no limits; quiet machine). Page:
  `npm run loadtime` (real GPU, ≈ 1.5 minutes, needs a build; exits with 1 over a limit). See "Loading".
- Sim hot spots: every game has a `sim.bench.ts` (`npm run bench`, CI runs it) over a scenario module
  (exporting setup / step; bastion3d `siege-fixture.ts`: `siege` towers only, `army` with
  soldiers and a geared hero) that fails over the step-time budget and
  over a per-step allocation budget (`simAllocBytes` from `@wc3dev/devtools/bench`). Times are medians, and the
  budget is multiplied by `machineScale()` (same package): a fixed reference workload (a grid Dijkstra plus
  cache-bound scattered writes; frozen, no game code) is timed just before each bench and compared with
  `REF_WORK_MS`, its time on the fastest CI runner kind (Xeon 6975P-C, ≈ 2.6 ms). A slower machine gets
  proportionally more time, a faster one keeps the plain budget. CI draws Intel Xeon 6975P-C and AMD EPYC 9V45,
  9V74 and 7763 runners, up to ≈ 1.8× apart on the siege bench; a reference must rank them as the bench does (a pure
  scatter loop ranked the EPYC 9V74 fastest and its benches failed). Each bench prints the reference and CPU: check
  a new reference against the bench on every runner kind. Frame performance:
  Playwright `@perf` tests (GPU machines only).
- A regression of more than 10% versus the last recorded result is a bug. Optimization commits include
  before/after numbers.
