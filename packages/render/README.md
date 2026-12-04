# @wc3dev/render

WebGPU renderer start-up and shared TSL pieces. Depends on `three` only; time / rage are passed in as nodes.

```ts
createRenderer(canvas, { antialias?, allowWebGL? }): Promise<WebGPURenderer | null> // null: show「需要最新版浏览器」
rendererOrStop(canvas, messageEl, opts?): Promise<WebGPURenderer> // else shows NO_WEBGPU_TEXT; hasWebGPU()
fitWindow(renderer, camera)                  // canvas at window size, camera aspect, on every resize
warmUp(scene, () => post.render()): number  // before the loop: draw once with all shown, unculled (compile all)
release(root)                                // subtree left the scene for good: free per-object GPU state
snoise(p: vec3), fbm(p: vec3): float; hash22(p: vec2): vec2; voronoiEdge(p: vec2): float // TSL noise, about [-1, 1]
new Impacts(n): { add(x, z, t, strength?), node } // ring of slam slots for the ground shader
impactCracks(col, xz, uTime, impacts): vec4 // slam cracks: (darkened colour, glow)
sstep(a, b, x): float // smoothstep allowing a > b (undefined in WGSL); bumpNormal(height, scale): vec3 normalNode
surfMat(o: SurfOpts, { uTime, uRage }): MeshPhysicalNodeMaterial // noise colour / crevices / veins / rust / glow
nightSky({ fog, moonDir, time, radius? }): Mesh                   // follows the camera on the GPU
nightStage(renderer, time, STAGE): { scene, camera, moon, key, fog, moonDir, follow(x, y, z), shadowFrustum() }
  // tone mapping, fog, env, hemi, shadowed moon, key light, sky; all numbers in the game's STAGE data table
gradedPipeline(renderer, scene, camera, { time, bloom?, saturation?, splitTint?, vignette?, grain? }): RenderPipeline
flameMat(time); shockMat(color, blending, inner): { mat, uT }; makePoints(n, color, blending): Points // .sprite
new ModelInstances(Map<key, {geo, mat}[]>, { capacity?, castShadow?, shadowLayer? }) // .group; add(key)
  // → slot, set(slot, m4), remove(slot), update() per frame; one InstancedMesh per (model, part), created up front;
  // shadowLayer: one merged shadow proxy per model on that layer
emit(ps, x, y, z, vx, vy, vz, life, size); stepPoints(ps, dt, motion({ grav, drag, grow, floor, ... }), t)
autoQuality(renderer, { details?, detail?(lv), targetMs?, maxRatio?, levels? }): { quality, frame(ms), pin(i?) }
  // adaptive render scale + game detail levels (detail(lv): e.g. shadow map size); pin(null) resumes; qualityLadder
createQuality<T>({ levels, targetMs, window?, upAfter? }): Quality<T>; pixelLevels(dpr, max?, min?): number[]
new InstanceCells(levels: { parts: {geo, mat}[], until, castShadow? }[], matrices, colors | null, { size, layer? })
  // .group into the scene; .update(eye, lod?, frustum?) per frame: distance LOD + per-cell box culling (pass the
  // frustum of the one pass that draws them: main camera, or stage.shadowFrustum() for shadow-only casters);
  // layer SHADOW_LAYER + castShadow: shadow-only casters (light.shadow.camera.layers.enable(SHADOW_LAYER))

import { fitWindow, gradedPipeline, nightStage, rendererOrStop } from '@wc3dev/render';
const renderer = await rendererOrStop(canvas, loadingEl, { allowWebGL: location.hash.includes('webgl') });
const { scene, camera, follow } = nightStage(renderer, uTime, STAGE);
fitWindow(renderer, camera); // each frame: follow(target.x, 0, target.z)
const post = gradedPipeline(renderer, scene, camera, { time: uTime });
const scale = autoQuality(renderer); // each frame: scale.frame(msSinceLastFrame); post.render();
```
