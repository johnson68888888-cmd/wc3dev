# @wc3dev/render
```ts
sharePalettes(root,minJoints); new RibbonStream(rows); new InstanceRows(geo,max,{field:4,...}) // take, data, end(mesh)
rendererOrStop(canvas, msgEl, { antialias?, allowWebGL?, deviceReady? }?) // @wc3dev/render/adapter → requestAdapter()
// MODEL_SOURCE.find / .lend; @wc3dev/render/model-reader → ahead = modelReader(textures); ahead.start(urls)
modelLoader(renderer, turn, textures?, ahead?, assemble?): { start(urls), load(url): Promise<GLTF>, done(): Promise }
  // blankMaps(mesh), whiteCopies: no own shader; lightMap(m); floatAttribute(attr, n?), worldGeometry(mesh, sizes)
groundPicker(camera, y = 0, relief?: Relief)(cx, cy, out) // ground at a client point; Relief { at(x, z), span }
warmUp(scene, () => post.render()); await gpuIdle(renderer) // compileAhead, compileLate, markLate, warmLate, LATE
runFrames(renderer, (dt, ms) => …, { maxDt?, scale?, perf?, loading?, first? }) // fitWindow(renderer, camera)
setInstance(mesh,i,x,y,z,yaw?,sx?,sy?,sz?) // yawMatrix(array,off,…), aimMatrix(array,off,x,y,z,dx,dy,dz,s?)
new PartBatch(template, coarse?) // put(clone, partSignalValue), end(far?), group. Materials may read partSignal
showInstances(mesh, n) // draw + upload first n, hidden at 0; uploadFirst(attr, n), uploadItem(attr, i); release(root)
snoise(p), fbm(p): float // ±1, voronoiEdge(p: vec2); tileNoise, tileFbm, tileHash, tileVoronoi, varyByCell
bakeTexture(renderer, (uv) => ({ alb, h, r }), size, nstr) / bakeLayers(renderer, [[pattern, nstr]], size): Baked
  // tiling { alb, nrm }, drawn by bakeQueued(renderer); raw: bakeTarget, bakePass(r, rt, node | bakeMaterial(node))
new Impacts(n): { add(x, z, t, strength?), node }; impactCracks(col, xz, uTime, imp): vec4 → crackGlow(vec4): vec3
sstep(a, b, x): float; uRgb([r, g, b]): uniform; opaque(rgb): colorNode; casterFrustum(view, toLight, drop, out)
perMaterial(node, read), shareGraph(from, to) // one graph = one generated shader per kind; each draw reads its values
fxRandom() // the effects' own random numbers: ids of late models take Math.random's; `.state` seeds a shot
nightStage(renderer, time, STAGE): { scene, camera, moon, key, fog, fogLook, moonDir, drawn, follow(x, y, z),
  // shadowFrustum() }; tone mapping, fog (fogLook uniforms), env, hemi, moon, key light, sky
gradedPipeline(renderer, scene, camera, { time, bloom?, variants?, finish?(rgb, src) }): { set, render, renderAll }
new ShockRings(n, HOT_RING | DUST_RING, segs?).mesh, new FlashLights({ n, color, range, decay }).group: fire(color?)
new Debris(geo, mat, n, rng, grav?, ground?) // .mesh; burst(x, y, z, n, spd, s0, s1, life), step(dt): tumbling chunks
new Flames(time, max, w, h) // .mesh; push(x, y, z, s, seed, eye) per flame, end(): 1 draw; SPARKS / EMBERS pool defs
  // new FxInstances(geo, mat({ t, seed }), n, shape?).mesh; fire(FxShot), step, clear; glowFamily / spellFamily mats
weatherFall(time): { sprite, centre, show(FallLook | null, 0..1) } // rain / snow (one pipeline) around `centre`
new ModelInstances(Map<key, ModelPart[]>, { capacity?, castShadow?, shadowLayer?, floats?, tint? }) // {geo, mat, ...}
  // → slot, set(slot, m4), setFloat(slot, float, v), remove(slot), update(); cut*: below / above an instance float
cutModel(parts, shell, float): below / above copies per material plus one merged shell
pointPools({ [k]: { n, color, blending, motion: { grav?, drag?, grow?, floor?, fadeIn?, peak?, swirl?, wind? } } },
  Relief?, WindVel? {x, z}) // → { pools, group, step(dt, t) }; emit(pools.k, x, y, z, vx, vy, vz, life, size): sprites
  // burst(pool, x, y, z, n, BurstShape, spd?, size?, life?): radial puff; jet(pool, x, y, z, dx, dy, dz, n, JetShape)
autoQuality(renderer, opts) → { quality, frame(ms), pin, pinStep } // pin(null) resumes adaptive scale + detail
computeDevice, IndirectDraws, HeightCull.prepare, buildKernel(…), computeArray, computeView
new InstanceCells(levels: { parts: {geo, mat, variant?}[], until, castShadow?, share? }[], matrices, colors, opts)
  // opts { size, levelSize?, farSize?, layer?, variants?, attributes? }; .update(eye, lod?, frusta?): LOD, culling
  // variants[i]-only parts; share: prefix (.setThin); SHADOW_LAYER+castShadow: shadow-only; hideInstance/showInstance
```
