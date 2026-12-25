# three notes

## WebGPURenderer + TSL basics

- Import from `three/webgpu` (core classes, renderer, node materials; never bare `three`, checked by rules.test) and
  `three/tsl` (nodes); types ship in @types/three. Addons from `three/addons/...` (bundled by Vite).
- `THREE.PCFSoftShadowMap` is deprecated (warns, falls back): use `THREE.PCFShadowMap`.
- `await renderer.init()` before the first render; drive frames with `renderer.setAnimationLoop` (returns a
  Promise: `void` it, Biome's noFloatingPromises is on).
- Materials: `MeshStandardNodeMaterial`, set `colorNode` / `emissiveNode`; `positionWorld`, `time`, `sin`, `floor`,
  `mod` from tsl.
- `new WebGPURenderer({ forceWebGL: true })` uses the WebGL2 backend. Headless cloud Chromium has `navigator.gpu`
  but `requestAdapter()` resolves null, so e2e opens the page with `#webgl` to force this backend on SwiftShader.
- Real users without an adapter get 「需要最新版浏览器」 (check `await navigator.gpu?.requestAdapter()`, not
  `'gpu' in navigator`).

## TSL lessons

- Nested `Loop()` calls all name their index `i`, so the inner one shadows the outer (only the diagonal runs).
  Use the two-range form `Loop(r, r, ({ i, j }) => …)` for 2D neighbourhoods.
- WGSL `smoothstep(a, b, x)` with a ≥ b is undefined: use `sstep` from `@wc3dev/render` for falling edges.
- The shadow pass reuses `positionNode` and reads `colorNode.a` with alphaTest: give every colorNode a vec4.
  `vec4(rgb, 1).a` still evaluates rgb (no folding), so each noise-coloured material got its own big shadow
  program; `opaque(rgb)` (@wc3dev/render) pins `.a` to a constant: boss 37 → 32 pipelines, ready 16 % sooner.
- InstancedMesh instancing is applied before `positionNode`; `positionLocal` inside it is already instanced. For
  custom per-instance data use `Mesh` + `InstancedBufferGeometry` (`instanceCount`) and `attribute('aX')`; outside
  `positionNode` (e.g. `colorNode`), `instancedDynamicBufferAttribute` on an InstancedMesh works (`ShockRings`).
- Camera-facing particles: `Sprite` + `SpriteNodeMaterial`, `sprite.count = n`, `positionNode` / `scaleNode` from
  `instancedDynamicBufferAttribute` (WebGPU has no sized points).
- Vertex-stage texture reads need `.level(float(0))`.
- Attribute `updateRanges`: both backends upload the listed ranges, then clear the list (so ranges can accumulate
  between uploads); an empty list uploads the whole array, and on WebGL a range of count 0 does too (`bufferSubData`
  length 0 = to the end). `addUpdateRange` allocates; `uploadFirst` / `uploadItem` (@wc3dev/render) wrap them.
- `uniformArray<'vec4'>(vectors, 'vec4')`: keep the Vector4 array and `.set()` its entries to update.
- Bake to a texture: `RenderTarget` + `QuadMesh(material)` with `material.fragmentNode` (skips lighting / tone mapping).
  `readRenderTargetPixelsAsync` returns rows top-down on WebGPU but bottom-up on the WebGL 2 backend.
- `material.fog` defaults on for node materials; turn it off for unlit overlays that had no fog before.
- Built single-file HTML: put `<meta charset>` inside an explicit `<head>`, or the inlined CSS pushes it past the
  first 1024 bytes and the page may decode as Latin-1.
- Bundle: three is ~870 KB of bastion3d's page (webgpu 400, core 250, tsl 215; the WebGL 2 fallback backend is
  ~90 KB of that and is needed). Aliasing `three` / `three/webgpu` / `three/tsl` to `three/src/*` saves only ~21 KB.
- A cold shader cache (first launch after an update) is mostly DXC time. A TSL function that repeats a heavy call in
  JS (4 octaves of `fbm`) unrolls into the shader and DXC inlines every copy: write it as `Loop`. One change took
  bastion3d's ground bake from 6.9 s to 0.9 s cold, frame rate unchanged.
- A normal draw creates its pipelines one by one; `createRenderPipelineAsync` compiles them in parallel. three only
  uses it when `pipelines.getForRender` gets a promise array. `compileAhead` (@wc3dev/render) passes one, for the
  main, shadow and post passes, and spreads the WGSL generation (main thread, 1.8 s) over many frames.
- `RenderObjects` disposes an object that was fetched but never drawn as if it had been: its share of the camera's
  uniform group is taken off the count, the buffer goes, and the next frame dies in `writeBuffer` (0.188).
  `compileAhead` guards against it (`keepShared`).
- A `PassNode` or shadow map draws once per node frame: call `renderer._nodes.nodeFrame.update()` before drawing the
  same frame again outside the animation loop.
- WebView2 caps its shader cache (`DawnWebGPUCache`) at about 10 MB and one build fills 9.5 MB. New shaders don't
  displace an old build's, so every start recompiled; the client empties the cache once per new exe
  (`shader_cache.rs`). `--gpu-disk-cache-size-kb` has no effect. wry's own arguments override
  `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS`: use `additionalBrowserArgs` in `tauri.conf.json`.
- The client's later starts stay 0.5 to 1 s behind Chrome's (2 s before 2026-12-25): WebView2's GPU sandbox keeps AMD's
  driver from writing its own cache. Turning the sandbox off (`--disable-gpu-sandbox`) gains 1.3 s and is a security
  setting: not done.
- `PassNode.compileAsync(renderer)` (scene pass) before `warmUp`'s frame: since the light set stays fixed, the frame
  reuses all of its pipelines (bastion3d: 31 async + 20 in the frame, 51 as before), ready 9 % sooner in SwiftShader
  (polling `__ready` every 50 ms; rAF polling showed a false 37 %). But the boss page then hangs CI's headless-shell
  GPU process every time (frame loop stalls, browser needs SIGKILL), and it skips the shadow and post passes.
  `compileAhead` replaces it and does nothing on the WebGL backend CI draws with.
- WebGPU compiles the pipelines of a draw in the GPU process after the draw call returns: await
  `queue.onSubmittedWorkDone()` (`gpuIdle`) after `warmUp`, or the frames behind it freeze. On a cold shader cache
  (first launch after an update, every fresh browser profile) that was 18 s for bastion3d before `compileAhead`.
- Every lit render object's cache key holds the scene's light set (light ids, `castShadow`), without the point lights
  (`LoopedLighting`; three's own `DynamicLighting` addon computes every light for every pixel, in range or not). Showing
  or hiding a light rebuilds each render object on its next draw: three releases the old pipeline and compiles a new
  one, so `_pipelines.caches.size` stays flat; count `renderer.backend.createRenderPipeline` calls to see it
  (e2e-utils).

## Compute and indirect draw on the WebGL 2 backend

Run in headless Chromium + SwiftShader with `new WebGPURenderer({ forceWebGL: true })` (three 0.187, backend
`WebGLBackend`); each result checked by readback.

- TSL compute works: `instancedArray(n, type)` + `Fn(...)().compute(n)` + `await renderer.computeAsync(k)`, results
  via `getArrayBufferAsync`. Read-modify-write over several dispatches and a vertex shader reading the compute output
  (`positionNode` with `buf.element(instanceIndex)`) both work. The WebGL backend runs compute as a transform-feedback
  point draw (`RASTERIZER_DISCARD`), so only element-wise `instanceIndex` kernels fit
  (limits read from the backend source, not run): no workgroups, shared memory, barriers, atomics or scatter writes.
- Indirect draw does not work: `geometry.setIndirect(IndirectStorageBufferAttribute)` is ignored (only
  `WebGPUBackend` reads it). Args with instanceCount 0 still drew (`geometry.instanceCount` = 1);
  only `geometry.instanceCount` is honoured.
  Indirect compute dispatch (`IndirectStorageBufferAttribute` as dispatch size) falls back to `computeNode.count`
  with a warning.
- So GPU-driven culling that writes draw args is WebGPU-only. A path e2e can test: compute writes per-instance data,
  CPU sets `instanceCount` (read the count back with `getArrayBufferAsync`, or keep it from the CPU side), and cull in
  the vertex shader by collapsing culled instances to a degenerate position.

## Skinned GLB models (frost knight & iron guard, hero-glb-view.ts)

- All models load through `modelLoader` (packages/render `gltf.ts`): `GLTFLoader` + `MeshoptDecoder`, textures by our
  own workers (`gltf-worker.ts`, three's Basis transcoder), since `KTX2Loader` makes a model wait for its textures.
  The GLBs use EXT_meshopt_compression, KHR_texture_basisu, KHR_mesh_quantization and
  KHR_materials_emissive_strength.
- `texture.source.dataReady = false` creates the GPU texture and skips the upload: shaders compile before the data is
  there. ETC1S and UASTC both become BC7 (1 byte a texel, RGBA8 is 4), so the codec only changes file size and
  error.
- three uploads a compressed texture with `queue.writeTexture` at its first draw. 900 MB in the warm-up frame held the
  main thread 3.6 s; `renderer.initTexture(tex)` as each model lands costs 0.14 s in total.
- The page keeps the block data after the upload unless it is dropped: `tex.onUpdate` empties each mip level's `data`.
  Never set `needsUpdate` on such a texture.
- Load before `warmUp` and add to the scene hidden: warmUp shows it for one frame, so its skinning pipelines compile
  at load (e2e `expectPipelines`).
- A two-layer mixer: per clip, one paused action of the upper-body tracks and one of the rest; set `action.time` and
  `setEffectiveWeight` each frame, then `mixer.update(0)`. Skinned meshes need `frustumCulled = false`
  (the bind-pose bounds miss the posed body).

## Shader compile time

Measured one pipeline at a time on the real GPU, in Chrome.

- `mx_noise_float` writes out its 8 corners, and every call is inlined: the driver spends most of its compile time
  there. `snoise` (packages/render) has the same values with the corners in a `Loop(8)`: −60 % compile time, equal GPU
  time.
- `select()` becomes a branch. `.uniformFlow()` makes it a WGSL `select` (the branches cost noise 14–22 % GPU time).
- A `Fn` parameter that is an expression is written out at each use: `.toVar()` it once (`settled` in
  `building-channels.ts`: the altar's shader 172 → 67 KB, 79 → 16 texture samples).
