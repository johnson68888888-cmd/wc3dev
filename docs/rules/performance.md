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
| Open to playable | ≤ 3 s | — |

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
- Grid searches (`packages/rts`): Dijkstra with step costs ≥ 1 uses `createBucketQueue` (O(1) push / pop, not a
  heap); before an A* to a target that may be cut off, check `createGridRegions` ids, so no search runs to its limit.
- A filter that keeps a minority of items in a tight loop writes every item and advances its count by the test
  (`n += +!(d2 > rr)`, core spatial-hash scan): a branch there mispredicts, and dropping it cut bastion3d's siege
  step by 16 %.
- Tight loops read typed arrays, not callbacks: cache per-cell rules into arrays (`createFlowField` does, 4×
  faster) and re-read only the cells that changed (bastion3d `flow.ts` diffs its buildings and takes felled tree
  cells from `fellTree`; a missed cell strands zombies), and bind imported tables to locals first (each access to an
  imported binding is checked). Enum-like `as const` objects read per entity likewise: `const { dying: DYING } =
  ZSTATE` at module level (property loads cost bastion3d's zombie step ≈ 3 %).

## Rendering

- Constant light set: adding, removing, showing or hiding a light (or its parent) recompiles every lit material
  (bastion3d: 13 pipelines, an 8 s SwiftShader frame, when one building caught fire). Pool lights (always in the
  scene, intensity 0 when free) and move them to where they matter (`FlashLights` for flashes; `flames.ts`: nearest
  flames).
- Repeated objects: InstancedMesh / BatchedMesh. Merge static geometry. Share materials from the material library;
  never clone per instance.
- Large-scale animation and particles on the GPU (TSL compute + storage buffers); CPU uploads only what changed.
- Instance lists refilled per frame: `setInstance` writes the matrix in place, `showInstances(mesh, n)` draws and
  uploads only the first n (`uploadFirst` for other instanced attributes); no scratch Object3D + `setMatrixAt`.
  It hides the mesh at n = 0: three still issues a draw (and shadow draw) for `count = 0`, so start empty meshes with
  `showInstances(mesh, 0)`, not `mesh.count = 0`.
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
  stutter. No async precompile before it (`docs/notes/three.md`). `expectPipelines` (e2e-utils) counts
  pipelines compiled after load: none allowed (bastion3d: 19 late pipelines → 0; boss arrival 10 → 0).
- Per-material numbers (colours, noise scale, bump, layer index) are uniforms (`uniform(x)`, `uRgb([r, g, b])`), not
  constants in the node graph: materials of one kind then share a shader program, so fewer compiles at load (boss
  viewer: 52 → 43 pipelines). Constants only where they change the structure (`kind` branches, features).
- The joint count of a skinned model is in its shader: pad every GLB rig to `RIG_JOINTS` (bastion3d:
  `heroes/rig-pad.ts`), or each count costs its own colour and shadow pipeline (81 → 79 after load, limit 80).
- A bake repeated per map keeps its material (`bakeMaterial`) and changes uniforms: a new material compiles its shader
  again (bastion3d splat map: 9 s → 0 per new map in software GL, where CI timed out).
- At most 16 sampled textures per shader stage (WebGPU's default limit; shadow and environment maps count): a material
  over it does not draw on such devices. Many layers of one size go in one array texture (`bakeLayers`). The smoke
  test checks every material (`expectSampledTextures`); bastion3d's ground samples 13.
- Model textures ship as KTX2 and load through `modelLoader` only: BC7 on the GPU (a 2K map with mips 5.6 MB, 22 MB as
  RGBA8), the page's copy dropped after the upload. New GLBs go through `tools/ktx2.mjs` (`scripts/art.test.ts` checks).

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
- Load time: `npm run loadtime -- <page.html>... [--runs 3]` (a fresh browser per run, median; for an A/B, build
  the old commit in a `git worktree` outside the repo). Poll `__ready` on a timer, not per frame:
  per-frame polling waits on the page's slow first frames and once showed a 37 % gain that was 9 %.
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
- Model build at load: `npm run bench -- models.bench` (bastion3d: crowd LODs, hero, guard, boss, buildings in Node;
  vertex checksums pin the output, so a faster build can't silently change a model). Warm build ≈ 135 ms in total:
  noise, curve sampling and three's geometry constructors dominate, `tag` / `xf` / `mergeVertices` are under 5 %.
- A regression of more than 10% versus the last recorded result is a bug. Optimization commits include
  before/after numbers.
