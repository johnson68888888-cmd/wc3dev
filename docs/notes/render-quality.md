# Render quality vs performance (audit, three 0.187 WebGPURenderer + TSL)

Scope: bastion3d and the shared view packages (render, figure, procgeo, brute, rts ghost). Budgets:
`docs/rules/performance.md`. Base commit d836d6a. "Measured" = run on linux4; "est." = static estimate, not run.

## Baseline

### Measured (software GL, 640 × 400, WebGL 2 backend; counts do not need a GPU)

Budget spec with `BUDGET_LOG=1` (`games/bastion3d/e2e/smoke.spec.ts -g budget`) plus a throwaway copy that keeps
full detail (`scale.pin(0)`) for the siege and horde steps:

| Scenario | Full detail | Cheapest step | Desktop budget | Phone budget |
|---|---|---|---|---|
| Opening view | 87 calls, 3.42 M tris | 73 calls, 1.65 M tris | 300 / 10 M | 150 / 3 M |
| + 60 buildings, 30 soldiers, 300 zombies, boss | 129 calls, 4.51 M tris | 110 calls, 2.58 M tris | | |
| + 3200 zombies (≈ 3500) | 136 calls, 4.94 M tris | 115 calls, 2.83 M tris | | |

- Desktop has ≈ 2× headroom on both axes. The phone step is the binding constraint: 94 % of its triangles and
  77 % of its draw calls in the horde. Any quality item that adds triangles must stay off on the cheapest step.
- CPU profile (`npm run alloc -- bastion3d --cpu`, same 3500-zombie siege, 20 s): only 2 frames drawn, so per-frame
  rows are upper bounds in Maglev (STATUS.md says the same). `zDraw` 4.2 ms/frame, three's `setPolygonOffset`
  1.2 ms, `updateRenderTarget` 0.6 ms; the sim rows (`scan`, `relax`, `followFlow`) are several catch-up steps.
- Frame time on a real GPU: not measured. linux4 has an Intel Raptor Lake UHD iGPU (8086:A78B, i915), exactly the
  desktop budget's device class, but no Vulkan ICD and the user is not in the `render` group, so Chromium gets no
  WebGPU adapter (tried Vulkan and GL ANGLE flags, headless_shell and chromium). Enabling it is a one-off machine
  step (install mesa Vulkan drivers, add the user to `render`); then the `@perf` test (`PERF=1`) runs here.

### Where frame time goes (static, file:line)

- Passes: one moon shadow map (PCF, 4096 / 2048 / 1024 by DETAIL, `games/bastion3d/src/data/view.ts:71`,
  `packages/render/src/stage.ts:73`), scene pass with 4× MSAA (`packages/render/src/post.ts:43`), BloomNode 5-mip
  chain (`post.ts:45`), one grade pass (saturation, tint, vignette, grain), ACES output transform.
- Main-pass draws: ground 1, water 1, sky 1, grass 1, forest cells (1 per part per visible 40 m cell,
  `packages/render/src/cells.ts:100`), rocks 1, walls 2, buildings 1 per model × part (`model-instances.ts`),
  zombies up to 8 variants × 3 LODs, soldiers 3, boss ≈ 9 skinned, overlays (bars, blobs, arrows, decals, rings,
  flames, particles) 1 each when non-empty.
- Shadow-pass draws: forest SHADOW_LAYER cells with coarse proxies, one merged proxy per building model, walls
  (box per type) and rocks (7 × 5 blob) as SHADOW_LAYER copies sharing the visible mesh's matrices; debris casts
  nothing. Rock cells in `InstanceCells` were tried and cost +5 draw calls (map-origin cell split), so rocks stay
  one mesh each for the main pass and the shadow pass.
  Also near zombies via their LOD 1 geometry (`zombie-view.ts:58`), soldiers via LOD 2 proxies, boss.
- Fragment-heavy shaders: the ground (8 albedo + 8 normal array samples, splat, site, territory, cliff, cracks,
  snow; `ground.ts`), triplanar surfaces (3 array samples per map on buildings, walls, rocks, trunks;
  `tri-mat.ts:79`), and 7 point lights (4 flame, 3 flash, kept at intensity 0 when idle so pipelines never
  recompile) looped in every lit fragment (`data/view.ts:106`, `data/fx.ts:82`).
- Vertex-heavy: crowds evaluate the 11-part FK gait per vertex (`packages/figure/src/crowd-pose.ts`) in the main
  and shadow passes; grass is up to 60k tufts × 6 tris (≈ 360k), one mesh, `frustumCulled = false`
  (`grass.ts:132`), every tuft goes through the vertex shader each frame with a `siteTex` lookup.
- CPU per frame: `zRender` loops all `Z.n` (`zombie-view.ts:79`); per visible zombie `inView`, `groundY`
  (`zombie-view.ts:99`) and `blobPush` samples `groundY` again (`bars.ts:115`); 16 floats per instance uploaded
  for the live prefix only (`packages/figure/src/crowd.ts:134`). No full-buffer uploads per frame.
- Quality ladder (`packages/render/src/quality.ts`): median of 30 frames vs a fixed 16.7 ms target for every
  device (`quality.ts:179`), pixel ratio 2 → 0.6 alternating with DETAIL (shadow map, LOD distance × 1 / 0.75 /
  0.5, grass × 1 / 0.75 / 0.5). DETAIL changes nothing else (no post, light or crowd toggles).

## Quality levers (three 0.187 WebGPURenderer + TSL)

Availability checked in `node_modules/three` (0.187.0). "In use" = found in the repo.

| Lever | State | Gain / cost / risk |
|---|---|---|
| PBR + IBL | MeshStandard everywhere, boss MeshPhysical; env = PMREM of the night sky dome at 1.0 (`stage.ts` `skyEnvironment`, static snapshot baked at load) | Done; the old indoor RoomEnvironment (0.14) made metal and wet ground read flat. The sky env is much dimmer overall (mean frame luminance ~70 → ~62 at 1.0 on the opening view), the hemisphere light carries the fill. |
| Shadows | 1 PCF map, box ±22..80 m follows the camera target without texel snapping (`stage.ts:88`, `camera.ts:119`) | Snapping the light to whole texels removes shimmer while panning: free. CSMShadowNode exists but each cascade re-draws casters (+draws, +tris, +sampled textures; ground already samples 12 of 16). Top-down RTS view: snap first, CSM not worth it. VSM: softer but light bleeding on thin casters, no. |
| AO | none; GTAONode / SSAONode available | Biggest "grounding" gain for crowds, buildings, foliage at a contact. GTAO from depth only (no MRT normals with MSAA), half resolution: est. 1–2 ms on an iGPU at 1080p. Gate to DETAIL 0. Risk: post toggles per DETAIL add pipelines that `warmUp` must compile. |
| Bloom | BloomNode, threshold 0.92 | Already in. Keep; could drop on the cheapest step (fill-rate). |
| AA | 4× MSAA scene pass; TRAANode, FXAA, SMAA available | Keep MSAA: alpha-to-coverage foliage / grass needs it. TRAA needs motion vectors; GPU-posed instanced crowds have no previous-frame pose, so they ghost. No. |
| Tone / colour | ACES, exposure 1.25, grade pass | Fine. AgX would desaturate the ember / blood reds the look relies on; no change. |
| Fog / atmosphere | FogExp2 (`stage.ts:76`) | Height fog (TSL `scene.fogNode`: density × height falloff, moon in-scatter tint) pools mist in valleys and over water and blends the horizon into the sky: ALU only, no draws. Godrays: a full-screen march, later. |
| LOD | forest and crowds have LODs (crowds 3: near ≤ 34 m, far ≤ 70 m, distant) | The phone horde sits at 2.83 M of 3 M tris. A 4th crowd LOD (≈ 150–200 tris) beyond ≈ 110 m frees ≈ 0.5–1 M tris (est.) for quality elsewhere. Animated impostors: much more work (bake per variant × gait frames), later. |
| Terrain detail | 1 m grid inside, splat 1024² (≈ 0.53 m/texel), 12 sampled textures | Parallax / POM: over the texture budget and per-pixel cost on the full-screen ground. Detail comes cheaper from AO + IBL. |
| Procedural model detail | brute `seg(n)` at build (BOSS_DETAIL 0.5), figure LOD 0/1/2 | Desktop has tris headroom: the boss at detail 0.75 on DETAIL 0 costs ≈ 60k tris per pass (est.), only while shown. Needs a rebuild per detail change; low value now. |
| Particles / VFX | CPU-stepped sprite pools, 1 draw each; weather on the GPU from `instanceIndex` | Already 1 draw per pool. GPU compute particles only pay off at tens of thousands of live sprites. |
| Lights | 7 point lights in every lit fragment | Flashes could become emissive + bloom + a ground light-splat decal, freeing 3 lights from every pixel. Measure on a GPU first. |

## Performance levers

| Lever | State | Assessment |
|---|---|---|
| Instancing / batching | InstancedMesh everywhere; ModelInstances for buildings; W-006 (待开) moves sites to it | Draw calls are not the limit (136 / 300 desktop). BatchedMesh works in 0.187 WebGPU but buys nothing over the current instancing. |
| Grass culling | one mesh, no culling | Put tufts in InstanceCells (40 m cells) with per-cell thinning by distance: off-screen tufts stop costing vertices and the tris counter (est. −40..70 % of grass tris, +≈ 6–10 draws). Low risk. |
| Shadow casters | walls / rocks full geometry under one bounding sphere; debris casts | Debris shadows are invisible at RTS distance: drop. Rocks into cells; walls with a merged proxy like buildings. Small gain, low risk. |
| GPU-driven crowds | CPU culls, buckets LOD and fills 16 floats per zombie; no compute in the repo | Upload the zombie SoA once, cull + LOD-bucket in a compute pass, draw indirect: CPU per frame → ≈ 0. But e2e runs the WebGL 2 backend (SwiftShader), which has no compute shaders or indirect draws; three emulates compute there only partly. A WebGPU-only path is one no test runs (rejected before for `compileAsync`, `docs/notes/three.md`). Spike first. |
| CPU crowd fill | 2–3 `groundY` per visible zombie | One `groundY` per zombie shared by the crowd, blob and bar: trivial. |
| Worker + OffscreenCanvas | none | Moves the whole view (three, scene, view modules) off the main thread; HUD and e2e `__dbg` handles stay on it. Large refactor for a ≤ 6 ms main-thread budget that is not proven exceeded. Not now. |
| Dynamic resolution | autoQuality ratio ladder, remembered per game | In place. |
| Frame pacing / tiers | fixed 16.7 ms target; first visit starts at the top rung | A first-visit start rung from device hints (coarse pointer, dpr, cores, adapter info) avoids a few stuttering windows on phones. Open question: phones target 60 (cheapest look, smooth) or 30 (`performance.md` budget, richer look); current code aims at 60 everywhere. |
| Real-GPU measurement | none on linux4 | Prerequisite for every ms figure above; see Baseline. |

## Roadmap (ranked by gain per risk)

| # | Item | Visual gain | Cost (est.) | Risk | Files |
|---|---|---|---|---|---|
| 1 | Shadow texel snapping | no shimmer when panning | 0 | low | `packages/render/src/stage.ts`, `packages/render/src/math.ts` |
| 2 | Night-sky IBL instead of RoomEnvironment | correct speculars, metal, wet looks | load-time bake, 0 per frame | low | `stage.ts`, `sky.ts`, game data `envIntensity` |
| 3 | Grass in cells | none (perf, frees tris for #5 / #6) | −tris, +6–10 draws | low | `games/bastion3d/src/grass.ts` |
| 4 | Height fog | depth, mood, horizon blend | ALU only | low | `stage.ts`, `games/bastion3d/src/data/weather.ts` |
| 5 | GTAO on DETAIL 0, post toggles per DETAIL | contact depth everywhere | 1–2 ms iGPU, 0 draws | medium | `post.ts`, `games/bastion3d/src/render.ts`, `data/view.ts` |
| 6 | 4th crowd LOD | none (phone tris headroom) | −0.5..1 M tris horde | medium | figure `prims.ts`, `crowd-models.ts`, `zombie-view.ts` |
| 7 | Shadow-caster trim (debris, rocks, walls) | none | −shadow draws / tris | low | `debris.ts`, `trees.ts`, `wall-models.ts` |
| 8 | One `groundY` per zombie | none | −CPU per zombie | low | `zombie-view.ts`, `bars.ts` |
| 9 | First-visit quality rung from device hints | fewer early stutters | 0 | low | `quality.ts`, game `render.ts` |
| 10 | Spike: compute + indirect on the WebGL 2 backend | enables GPU crowds later | doc only | low | `docs/notes/three.md` |
| 11 | Real-GPU baseline on the iGPU | turns every est. into a number | machine setup | low | `docs/STATUS.md` |

Order constraints: 1 → 2 → 4 share `stage.ts` (chain). 5 after 2 (both change the look; compare once). 6 and 8
share `zombie-view.ts` (chain 8 → 6). Measure-first (after 11): point-light reduction, godrays, boss detail on
DETAIL 0, phone 30 vs 60 fps target.

Not recommended now: CSM, TRAA / TAAU, SSR, VSM, POM, Worker + OffscreenCanvas, BatchedMesh migration.
