# Render quality vs performance (audit, three 0.187 WebGPURenderer + TSL)

Scope: bastion3d and the shared view packages (render, figure, procgeo, brute, rts ghost). Budgets:
`docs/rules/performance.md`. Base commit d836d6a. "Measured" = run on linux4; "est." = static estimate, not run.

## Baseline

### Measured (software GL, 640 × 400, WebGL 2 backend; counts do not need a GPU)

Budget spec with `BUDGET_LOG=1` (`games/bastion3d/e2e/smoke.spec.ts -g budget`) plus a throwaway copy that keeps
full detail (`scale.pin(0)`) for the siege and horde steps:

| Scenario | Full detail | Cheapest step | Desktop budget | Phone budget |
|---|---|---|---|---|
| Opening view | 93 calls, 3.30 M tris | 79 calls, 1.57 M tris | 300 / 10 M | 150 / 3 M |
| + 60 buildings, 30 soldiers, 300 zombies, boss | 129 calls, 4.51 M tris (before grass cells) | 121 calls, 2.46 M tris | | |
| + 3200 zombies (≈ 3500) | 136 calls, 4.94 M tris (before grass cells) | 126 calls, 2.54 M tris | | |

- Desktop has ≈ 2× headroom on both axes. The phone step is the binding constraint: 94 % of its triangles and
  77 % of its draw calls in the horde. Any quality item that adds triangles must stay off on the cheapest step.
- CPU profile (`npm run alloc -- bastion3d --cpu`, same 3500-zombie siege, 20 s): only 2 frames drawn, so per-frame
  rows are upper bounds in Maglev (STATUS.md says the same). `zDraw` 4.2 ms/frame, three's `setPolygonOffset`
  1.2 ms, `updateRenderTarget` 0.6 ms; the sim rows (`scan`, `relax`, `followFlow`) are several catch-up steps.
### Measured (real iGPU: Intel gen-12lp, Vulkan, 1280 × 800)

`npm run gpu-perf [-- --hash '#webgl#perf' --dist <m> --zombies <n> --steps 0,5]` (`scripts/gpu-perf.ts`; the
`realGPU` launch preset in `scripts/browser.ts`; `PERF=1` uses the same preset and the @perf test fails if the adapter
is a fallback one). Adapter: vendor intel, architecture gen-12lp, `isFallbackAdapter` false. Siege: 60 buildings,
30 soldiers, boss, 3000 zombies at 30–80 m (all LODs). Each step pinned, 3 s settle, median of six 1 s HUD readings;
the HUD frame interval is quantised to the 60 Hz vsync (16.7 ms multiples). Camera at `startDist` 42 m unless noted.
Main-thread ms = HUD spans `sim` + `cpu render`. `sim` is scaled to the cost per 60 fps frame: at 8 fps the loop
runs ≈ 3–8 catch-up steps per frame (≈ 0.7 ms each), so the raw span said 2–4 ms where a 60 fps frame pays ≈ 0.25 ms.
Before the scaling the step-0 total read 5.7–7.1 ms; after: sim 0.3–1.0 + cpu render 2.7–4 ms (spikes of 6–10 ms only
under machine load ≥ 5). The cpu render rest is flat three per-draw cost (≈ 35 µs × ≈ 70 main + 38 shadow objects,
mostly forest cells), no single hot spot.
**Machine load at run time: load average 0.4–1.1 (idle) for the table; a first pass under load average 25–33 gave
the same frame times within ±15 %, so the GPU is the limit, not CPU contention.**

| Step (ratio / detail) | WebGPU fps · frame ms | WebGL 2 fps · frame ms | main thread ms (WebGPU / WebGL) | calls | k tris |
|---|---|---|---|---|---|
| 0 (1.00 / 0) | 8 · 133 | 8 · 143 | 6.4 / 6.5 | 134 | 4511 |
| 1 (1.00 / 1) | 8 · 129 | 8 · 129 | 6.6 / 5.9 | 130 | 3524 |
| 2 (0.85 / 1) | 8 · 129 | 8 · 129 | 6.3 / 5.8 | 130 | 3696 |
| 3 (0.85 / 2) | 9 · 133 | 7 · 140 | 7.0 / 7.1 | 126 | 2760 |
| 4 (0.70 / 2) | 10 · 97 | 10 · 106 | 6.8 / 6.7 | 128 | 2820 |
| 5 (0.60 / 2) | 12 · 89 | 11 · 94 | 6.0 / 5.7 | 129 | 2943 |

Camera extremes, 3000-zombie siege and the opening view (no siege), WebGPU, forest shown vs hidden (throwaway
`#notrees` toggle hiding the `InstanceCells` groups of `trees.ts`, not committed):

| Scene, camera | Step | Forest shown: fps · ms · calls · k tris | Forest hidden | Forest share of frame |
|---|---|---|---|---|
| Siege, 42 m | 0 | 8 · 125 · 134 · 4482 | 13 · 86 · 81 · 1810 | 31 % |
| Siege, 42 m | 5 | 13 · 75 · 128 · 2744 | 13 · 75 · 85 · 1608 | 0 % (floor at 75 ms) |
| Siege, 110 m (maxDist) | 0 | 6 · 225 · 181 · 5421 | 11 · 94 · 96 · 2716 | 58 % |
| Siege, 110 m | 5 | 8 · 125 · 177 · 4349 | 15 · 67 · 92 · 1643 | 47 % |
| Opening view, 42 m | 0 | 11 · 94 · 93 · 3266 | 24 · 42 · 38 · 439 | 55 % |
| Opening view, 42 m | 5 | 32 · 31 · 79 · 1534 | 60 · 17 · 36 · 384 | 47 % |
| Opening view, 110 m | 0 | 5 · 188 · 142 · 3364 | 22 · 46 · 57 · 639 | 76 % |
| Opening view, 110 m | 5 | 10 · 97 · 136 · 3182 | 52 · 19 · 51 · 458 | 80 % |

- The forest costs 2.5–2.8 M tris and ≈ 50 draws in every view: 31–80 % of the frame (> 25 %) except the cheapest
  siege step at 42 m (same 75 ms hidden or shown: another cost is the floor there). The zombie crowd adds
  ≈ 1.4–1.6 M tris and ≈ 40–45 ms on top.
- Tris per tree (since the Hunyuan fir, `fir-glb.ts`): fir near LOD 1200 (within `farAt` 45 m), far LOD 300 (to
  `farthestAt` 80 m, then the 56-tri procedural proxy), shadow = the procedural pine 184 / 56 (dropped beyond
  `shadowFarAt` 90 m; the fir's own 300-tri shadow took the opening view to ≈ 9 M tris); dead tree near 816, far 246,
  shadow 52; ring pine 168. The numbers above predate the fir (pine near 1134 / 1038, 2 variants, foliage + trunk).
- `@perf` test (`#test`, WebGPU, the 3000-zombie siege of `selftest.ts`, cheapest quality step pinned): measures the
  animation-frame interval of the running game loop, the HUD's own number: 117 ms mean at step 5 vs 129 ms on the
  HUD (`gpu-perf`, same load, 0.9×); it fails the 33 ms check on this iGPU, the sim-step check (< 8 ms) passes. The
  earlier version drew extra frames and drained the GPU after each while the game's own loop kept rendering: both
  queued on one GPU, 517 ms / frame (4-5× the HUD), 2000 ms under load; never draw from a check, read the loop.
- Over budget on this iGPU (desktop 60 fps / 6 ms main thread, phone 30 fps / 12 ms):
  - **Frame rate** on every step of the siege: best 13 fps (5× under 60, 2.3× under the phone's 30); the opening
    view reaches 11 fps at step 0 and 32 fps at the cheapest step; at maxDist 5–10 fps.
  - **Main-thread JS** 5.7–7.1 ms: marginally over the 6 ms desktop budget, inside the phone one.
  - Draw calls (≤ 181) and tris (≤ 5.4 M of 10 M) are inside the desktop budget; steps 3–5 of the 42 m siege
    (2.8–2.9 M tris) are inside the phone's 3 M, but at maxDist they are not (4.3 M).
- Step cost is nearly flat: pixel ratio 0.85 → 0.6 (detail 2) saves 33 % (133 → 89 ms); detail 0 → 2 cuts tris by
  39 % for 0 % of the time (133 → 133 ms). Fill rate matters little; geometry load is the binding cost (split per pass
  below), and the forest is its largest part.
- WebGPU vs WebGL 2 backend on the same GPU: within noise (±10 %), no backend advantage seen.

### Per-pass split on the real iGPU (W-029, forest hidden, step 5 = ratio 0.6 / detail 2)

Throwaway patches, not committed: `#notrees` (hide the forest cells), `#msaa0` (`samples: 0`), `#ts` (`trackTimestamp`
on the renderer; `resolveTimestampsAsync('render')` works on this iGPU without a flag), `#zflat` / `#zbasic` /
`#zstatic` (zombie material flat / unlit / no pose). Pass order = timestamp uid: moon shadow, scene (MSAA 4×), grade
(bloom and AO are off at detail 2). `gpu-perf` now waits until no other process holds the render node: other cards'
Chromium on the same iGPU gave 200–700 ms hitches, so the tables above (taken without that gate) may be inflated.

| View (step 5) | shadow | scene | grade | total |
|---|---|---|---|---|
| Opening view, no siege | 0.4 | 13.7 (11.3 with MSAA off) | 0.3 | 14.4 ms → 16.7 ms vsync, 60 fps |
| Siege, 3000 zombies | 0.4 | 32 → 60 over the first ≈ 25 s | 1.4–6 | 34 → 63 ms |

- The cheapest step holds ≥ 30 fps in the opening view (16.7 ms HUD median). The siege does not: the scene pass is
  95 % of GPU time, the shadow pass 1 %, post 4–10 %; GPU clock stayed at 1550 MHz (`gt_cur_freq_mhz`), so it is not
  throttling.
- Scene-pass toggles in the siege: MSAA off −6…−7 ms (opening view step 0: −22 ms), point lights off ≈ −5 ms, moon
  shadow off 0 ms. Zombie material flat, unlit, or unlit + no pose: 32–51 ms vs 32–60 ms standard, no change, so the
  crowd's vertex and fragment shaders are not the limit; hiding the 3000 zombies (or buildings, or soldiers, or boss)
  alone leaves 21–47 ms vs 13.7 for the opening view: the cost is not additive per object class.
- Hiding one scene child at a time (noisy, the browser crashed after ≈ 30 of 100 children): the zombie LOD groups of
  ≈ 1.5k tris per zombie cost 12–13 ms each, one 220k-tri non-instanced mesh 7 ms, each directional light 2–4 ms.
  Zombie tris per LOD: full ≈ 10k, far ≈ 1.5k, distant ≈ 800, farthest ≈ 200.
- Cause of the growth (W-040): the 220k-tri ground's fragment shader ran `impactCracks` (simplex noise + voronoi per
  slot) for every screen pixel while a boss slam was < 14 s old, not only near the impact. Siege scene pass at
  late state: 85 ms with 4 live slots, 58 ms with the slots cleared (hiding only the ground: −33 ms); cost is
  content-driven (sim frozen = flat; fast-forward reproduces it). Fix: `If(d < R)` early-out in
  `packages/render/src/cracks.ts` (outside R the mask is 0, output unchanged): 59.5 ms with live slots = cleared.
  Live scene pass (GPU timestamps): before t5=38.4 / t25=66.5 ms, after t5=39.1 / t25=50.1 ms (growth 1.73x → 1.28x).
  What still grows: zombies walking closer (770/778-tri LOD classes 0 → ~300 each), point lights over more covered
  pixels (+3 ms late), ground +2 ms. Tightening `CROWD_LOD` 34/70/120 → 30/40/60 m gave live 39.7 → 46.1 (1.16), but
  it is a visible quality change and was not kept (follow-up).
  MSAA is the largest remaining single switch
  but samples are fixed at pass creation (WebGPU: 1 or 4), so a per-step switch needs a second pass variant; not done.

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
  Forest cell sizes (W-035, step 0 siege, 3 runs each, base 135 calls / 4.5 M tris / cpu render 3.3 ms): shadow cells
  40 → 80 m (dead 60 → 120) cut 15 calls, +1.1 M shadow tris, cpu 3.0–3.2 ms (kept). Main cells 40 → 60 m with farAt
  45 → 35: 113 calls but 6.5 M tris (kept at 40 / 45). Dead-tree main cells 80 m and ring cells 120 m: no calls saved
  (ring: +7), more tris. cpu render is noisy (±0.3 ms) and the iGPU is the limit at 7 fps, so calls alone move it
  little.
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
| Shadows | 1 PCF map, box ±22..80 m follows the camera target without texel snapping (`stage.ts:88`, `camera.ts:119`) | Snapping the light to whole texels removes shimmer while panning: free. CSMShadowNode exists but each cascade re-draws casters (+draws, +tris, +sampled textures; ground already samples 13 of 16). Top-down RTS view: snap first, CSM not worth it. VSM: softer but light bleeding on thin casters, no. |
| AO | none; GTAONode / SSAONode available | Biggest "grounding" gain for crowds, buildings, foliage at a contact. GTAO from depth only (no MRT normals with MSAA), half resolution: est. 1–2 ms on an iGPU at 1080p. Gate to DETAIL 0. Risk: post toggles per DETAIL add pipelines that `warmUp` must compile. |
| Bloom | BloomNode, threshold 0.92 | Already in. Keep; could drop on the cheapest step (fill-rate). |
| AA | 4× MSAA scene pass; TRAANode, FXAA, SMAA available | Keep MSAA: alpha-to-coverage foliage / grass needs it. TRAA needs motion vectors; GPU-posed instanced crowds have no previous-frame pose, so they ghost. No. |
| Tone / colour | ACES, exposure 1.25, grade pass | Fine. AgX would desaturate the ember / blood reds the look relies on; no change. |
| Fog / atmosphere | FogExp2 → done: height fog (`fog.ts`, `stage.ts`) | Height fog (TSL `scene.fogNode`: density × height falloff, moon in-scatter tint) pools mist in valleys and over water and blends the horizon into the sky: ALU only, no draws. Godrays: a full-screen march, later. |
| LOD | forest and crowds have LODs (crowds 3: near ≤ 34 m, far ≤ 70 m, distant) | The phone horde sits at 2.83 M of 3 M tris. A 4th crowd LOD (≈ 150–200 tris) beyond ≈ 110 m frees ≈ 0.5–1 M tris (est.) for quality elsewhere. Animated impostors: much more work (bake per variant × gait frames), later. |
| Terrain detail | 1 m grid inside, splat 1024² (≈ 0.53 m/texel), 12 sampled textures | Parallax / POM: over the texture budget and per-pixel cost on the full-screen ground. Detail comes cheaper from AO + IBL. |
| Procedural model detail | brute `seg(n)` at build (BOSS_DETAIL 0.5), figure LOD 0/1/2 | Desktop has tris headroom: the boss at detail 0.75 on DETAIL 0 costs ≈ 60k tris per pass (est.), only while shown. Needs a rebuild per detail change; low value now. |
| Particles / VFX | CPU-stepped sprite pools, 1 draw each; weather on the GPU from `instanceIndex` | Already 1 draw per pool. GPU compute particles only pay off at tens of thousands of live sprites. |
| Lights | 7 point lights in every lit fragment | Flashes could become emissive + bloom + a ground light-splat decal, freeing 3 lights from every pixel. Measure on a GPU first. |

## Performance levers

| Lever | State | Assessment |
|---|---|---|
| Instancing / batching | InstancedMesh everywhere; ModelInstances for buildings; W-006 (待开) moves sites to it | Draw calls are not the limit (136 / 300 desktop). BatchedMesh works in 0.187 WebGPU but buys nothing over the current instancing. |
| Grass culling | InstanceCells (`GRASS.cell` 40 m): per-cell frustum cull, share of tufts by distance (`GRASS.levels`), `detail.grass` thins all | Done: opening view −0.12 M tris, +6 draws. |
| Shadow casters | walls / rocks full geometry under one bounding sphere; debris casts | Debris shadows are invisible at RTS distance: drop. Rocks into cells; walls with a merged proxy like buildings. Small gain, low risk. |
| GPU-driven crowds | CPU culls, buckets LOD and fills 16 floats per zombie; no compute in the repo | Upload the zombie SoA once, cull + LOD-bucket in a compute pass, draw indirect: CPU per frame → ≈ 0. But e2e runs the WebGL 2 backend (SwiftShader), which has no compute shaders or indirect draws; three emulates compute there only partly. A WebGPU-only path is one no test runs (rejected before for `compileAsync`, `docs/notes/three.md`). Spike first. |
| CPU crowd fill | 2–3 `groundY` per visible zombie | One `groundY` per zombie shared by the crowd, blob and bar: trivial. |
| Worker + OffscreenCanvas | none | Moves the whole view (three, scene, view modules) off the main thread; HUD and e2e `__dbg` handles stay on it. Large refactor for a ≤ 6 ms main-thread budget that is not proven exceeded. Not now. |
| Dynamic resolution | autoQuality ratio ladder, remembered per game | In place. |
| Frame pacing / tiers | fixed 16.7 ms target; first visit starts at the top rung | A first-visit start rung from device hints (coarse pointer, dpr, cores, adapter info) avoids a few stuttering windows on phones. Open question: phones target 60 (cheapest look, smooth) or 30 (`performance.md` budget, richer look); current code aims at 60 everywhere. |
| Real-GPU measurement | linux4 iGPU via `npm run gpu-perf` / `PERF=1` | Baseline measured (see above); rerun it after every change that claims an ms gain, on an idle machine. |

## Roadmap (ranked by gain per risk)

| # | Item | Visual gain | Cost (est.) | Risk | Files |
|---|---|---|---|---|---|
| 1 | Shadow texel snapping | no shimmer when panning | 0 | low | `packages/render/src/stage.ts`, `packages/render/src/math.ts` |
| 2 | Night-sky IBL instead of RoomEnvironment | correct speculars, metal, wet looks | load-time bake, 0 per frame | low | `stage.ts`, `sky.ts`, game data `envIntensity` |
| 4 | Height fog | depth, mood, horizon blend | ALU only | low | `stage.ts`, `games/bastion3d/src/data/weather.ts` |
| 5 | GTAO on DETAIL 0, post toggles per DETAIL | contact depth everywhere | 1–2 ms iGPU, 0 draws | medium | `post.ts`, `games/bastion3d/src/render/render.ts`, `data/view.ts` |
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

## Late-siege scene-pass growth (W-080)

Live GPU timestamps, scene pass t25/t5 1.26 -> 1.10-1.13. Growth was crowd fragment noise and per-light cost (+5 ms)
and boss physical materials (+3 ms); point lights stayed ~9 ms. Fix: zombie LODs lo/lo2/lo3 are flat (no noise / veins /
bump), lo3 is also unlit (tint x `GU.uFarLight`, set in night-view.ts from hemi + moon); LOD distances far 50 /
farthest 80; boss mats `lite` (no clearcoat / sheen, 2 noise octaves, no bump). The far-light factors in
`data/view.ts` `FAR_LIGHT` were calibrated on a day screenshot only; check night if the look drifts.
