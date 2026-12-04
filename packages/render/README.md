# @wc3dev/render

WebGPU renderer start-up and shared TSL helpers. Depends on `three` only.

```ts
createRenderer(canvas, { antialias?, allowWebGL? }): Promise<WebGPURenderer | null> // null: show「需要最新版浏览器」
hasWebGPU(): Promise<boolean>                // a real adapter, not just navigator.gpu
snoise(p: vec3): float                       // gradient noise, about [-1, 1]
fbm(p: vec3): float                          // 4 octaves of snoise
hash22(p: vec2): vec2                        // two hashes in [0, 1)
voronoiEdge(p: vec2): float                  // distance to the nearest cell border
bumpNormal(height: float, scale): vec3       // view-space normal for normalNode
sstep(a: number, b: number, x): float        // smoothstep that allows a > b (undefined in WGSL)
```

```ts
import { createRenderer, fbm, sstep } from '@wc3dev/render';
const renderer = await createRenderer(canvas, { allowWebGL: location.hash.includes('webgl') });
if (!renderer) showUnsupported();
mat.colorNode = vec4(mix(dark, light, sstep(0.6, 0.2, fbm(positionWorld))), 1);
```
