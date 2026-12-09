# @wc3dev/render
WebGPU renderer start-up and shared TSL pieces. Depends on `three` only; time / rage are passed in as nodes.
```ts
rendererOrStop(canvas, msgEl, { antialias?, allowWebGL? }?): Promise<WebGPURenderer> // #webgl: WebGL 2 ok
groundPicker(camera, y = 0, relief?: Relief)(cx, cy, out) // ground at a client point; Relief { at(x, z), span }
warmUp(scene, () => post.render()): number  // before the loop: draw once with all but lights shown, unculled
runFrames(renderer, (dt, ms) => …, { maxDt?, scale?, perf?, loading?, first? }) // frame loop; then __ready
setInstance(mesh, i, x, y, z, yaw?, sx?, sy?, sz?) // yaw-only instance matrix; yawMatrix(array, offset, …same);
  // aimMatrix(array, offset, x, y, z, dx, dy, dz, s?): +z toward (dx, dy, dz) like Object3D.lookAt (arrows)
showInstances(mesh, n) // draw + upload first n, hidden at 0; uploadFirst(attr, n), uploadItem(attr, i); release(root)
snoise(p: vec3), fbm(p: vec3): float // TSL noise, about [-1, 1]; voronoiEdge(p: vec2); surfNoise(P) (surfMat's)
tileNoise(p, per), tileFbm(p, per, oct), tileHash(p), tileVoronoi(p, per) → (F1, F2 - F1, id); varyByCell(c, id, amt)
bakeTexture(renderer, (uv) => ({ alb, h, r }), size, nstr) / bakeLayers(renderer, [[pattern, nstr]], size): Baked
  // { alb, nrm } tiling maps (bakeLayers: array texture); bakeTarget, bakePass(r, rt, node | bakeMaterial(node)): raw
new Impacts(n): { add(x, z, t, strength?), node }; impactCracks(col, xz, uTime, imp): vec4 → crackGlow(vec4): vec3
sstep(a, b, x): float // a > b ok (WGSL); uRgb([r, g, b]): colour uniform; opaque(rgb): colorNode, constant alpha 1
surfMat(o: SurfOpts, { uTime, uRage }): MeshPhysicalNodeMaterial // noise surface; bumpNormal(height, scale): vec3
nightStage(renderer, time, STAGE): { scene, camera, moon, key, fog, fogLook, moonDir, follow(x, y, z), shadowFrustum() }
  // tone mapping, height fog (fogLook uniforms), env, hemi, shadowed moon, key light, sky dome; numbers: STAGE table
gradedPipeline(renderer, scene, camera, { time, bloom?, variants?: {ao, bloom}[] }): { set(f), render(), renderAll() }
new ShockRings(n, HOT_RING | DUST_RING, segs?).mesh, new FlashLights({ n, color, range, decay }).group: fire, step(dt)
new Debris(geo, mat, n, rng, grav?, ground?) // .mesh; burst(x, y, z, n, spd, s0, s1, life), step(dt): tumbling chunks
new Flames(time, max, w, h) // .mesh; push(x, y, z, s, seed, eye) per flame, end(): 1 draw; SPARKS / EMBERS pool defs
  // new FxInstances(geo, ({ t, seed }) => mat, n, shape?: FxShape).mesh; fire(FxShot), step(dt), clear()
weatherFall(time): { sprite, centre, show(FallLook | null, 0..1) } // rain / snow (one pipeline) around `centre`
new ModelInstances(Map<key, ModelPart[]>, { capacity?, castShadow?, shadowLayer?, floats? }) // .group; add(key)
  // → slot, set(slot, m4), setFloat(slot, float, v), remove(slot), update(); cut*: below / above an instance float
mergeLayers(parts, Map<mat, layer>, layeredMat, attr): one part; cutModel(parts, shell, float), cutMat(m, float, side)
pointPools({ [k]: { n, color, blending, motion: { grav?, drag?, grow?, floor?, fadeIn?, peak?, swirl?, wind? } } },
  Relief?, WindVel? {x, z}) // → { pools, group, step(dt, t) }; emit(pools.k, x, y, z, vx, vy, vz, life, size): sprites
  // burst(pool, x, y, z, n, BurstShape, spd?, size?, life?): radial puff; jet(pool, x, y, z, dx, dy, dz, n, JetShape)
autoQuality(renderer, { details?, detail?(lv), remember?, targetMs?, maxRatio?, levels? }) → { quality, frame(ms),
  pin, pinStep }: adaptive scale + detail; pin(null) resumes; pinStep({ ratio, detail }): best step that cheap
new InstanceCells(levels: { parts: {geo, mat, variant?}[], until, castShadow?, share? }[], matrices, colors, opts)
  // opts { size, layer?, variants?, attributes? }; .update(eye, lod?, frustum?) per frame: distance LOD + cell culling
  // variants[i]-only parts; share: prefix drawn (.setThin(t)); SHADOW_LAYER+castShadow: shadow-only;
  // hideInstance(c, i) / showInstance(c, i, matrix)
const renderer = await rendererOrStop(canvas, loadingEl);
const { scene, camera, follow } = nightStage(renderer, uTime, STAGE); fitWindow(renderer, camera); // follow(x, 0, z)
const post = gradedPipeline(renderer, scene, camera, { time: uTime }); runFrames(renderer, () => post.render());
```
