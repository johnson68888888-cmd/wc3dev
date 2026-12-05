# three notes

## 0.170 → 0.187 (WebGLRenderer, examples/jsm postprocessing)

- `THREE.PCFSoftShadowMap` removed (warns and falls back). Use `THREE.PCFShadowMap`.
- Nothing else visible in bastion3d / boss: EffectComposer, RenderPass, ShaderPass, UnrealBloomPass,
  InstancedMesh, onBeforeCompile all unchanged. Screenshot comparison 0.170 vs 0.187 identical.
- Import addons from `three/addons/...` (bundled by Vite, no importmap / CDN).

## WebGPURenderer + TSL (games/_template)

- Import from `three/webgpu` (renderer, node materials) and `three/tsl` (nodes); types ship in @types/three.
- `await renderer.init()` before the first render; drive frames with `renderer.setAnimationLoop`.
- Materials: `MeshStandardNodeMaterial`, set `colorNode` / `emissiveNode`; `positionWorld`, `time`, `sin`, `floor`, `mod` from tsl.
- `new WebGPURenderer({ forceWebGL: true })` uses the WebGL2 backend. Headless cloud Chromium has `navigator.gpu`
  but `requestAdapter()` resolves null, so e2e opens the page with `#webgl` to force this backend on SwiftShader.
- Real users without an adapter get 「需要最新版浏览器」 (check `await navigator.gpu?.requestAdapter()`, not `'gpu' in navigator`).

## TSL port of bastion3d (lessons)

- Nested `Loop()` calls all name their index `i`, so the inner one shadows the outer (only the diagonal runs).
  Use the two-range form `Loop(r, r, ({ i, j }) => …)` for 2D neighbourhoods.
- WGSL `smoothstep(a, b, x)` with a ≥ b is undefined: use `sstep` from `@wc3dev/render` for falling edges.
- The shadow pass reuses `positionNode` and reads `colorNode.a` with alphaTest: give every colorNode a vec4.
- InstancedMesh instancing is applied before `positionNode`; `positionLocal` inside it is already instanced. For
  custom per-instance data use `Mesh` + `InstancedBufferGeometry` (`instanceCount`) and `attribute('aX')`.
- Camera-facing particles: `Sprite` + `SpriteNodeMaterial`, `sprite.count = n`, `positionNode` / `scaleNode` from
  `instancedDynamicBufferAttribute` (WebGPU has no sized points).
- Vertex-stage texture reads need `.level(float(0))`.
- `uniformArray<'vec4'>(vectors, 'vec4')`: keep the Vector4 array and `.set()` its entries to update.
- Bake to a texture: `RenderTarget` + `QuadMesh(material)` with `material.fragmentNode` (skips lighting / tone mapping).
  `readRenderTargetPixelsAsync` returns rows top-down on WebGPU but bottom-up on the WebGL 2 backend.
- `material.fog` defaults on for node materials; turn it off for unlit overlays that had no fog before.
- Built single-file HTML: put `<meta charset>` inside an explicit `<head>`, or the inlined CSS pushes it past the
  first 1024 bytes and the page may decode as Latin-1.
- Bundle: three is ~870 KB of bastion3d's 1.1 MB (webgpu 400, core 250, tsl 215; the WebGL 2 fallback backend is
  ~90 KB of that and is needed). Aliasing `three` / `three/webgpu` / `three/tsl` to `three/src/*` saves only ~21 KB.
- `PassNode.compileAsync(renderer)` (scene pass) before `warmUp`'s draw: ready ~10 % sooner in SwiftShader (noisy),
  but 5–7 of its pipelines are never reused by the real render (cache-key mismatch) and one can still compile in
  play; shadows are skipped during precompile anyway. Not adopted.
