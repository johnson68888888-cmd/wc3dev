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
