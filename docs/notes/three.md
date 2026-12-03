# three notes

## 0.170 → 0.187 (WebGLRenderer, examples/jsm postprocessing)

- `THREE.PCFSoftShadowMap` removed (warns and falls back). Use `THREE.PCFShadowMap`.
- Nothing else visible in bastion3d / boss: EffectComposer, RenderPass, ShaderPass, UnrealBloomPass,
  InstancedMesh, onBeforeCompile all unchanged. Screenshot comparison 0.170 vs 0.187 identical.
- Import addons from `three/addons/...` (bundled by Vite, no importmap / CDN).
