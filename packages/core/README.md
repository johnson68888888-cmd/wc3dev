# @wc3dev/core

Pure TypeScript, no three.js, no DOM (runs in Node and Workers).

- `clamp(x, a, b)`, `lerp(a, b, t)`, `smooth(a, b, x)` (smoothstep), `TAU`, `angDiff(a, b)` (signed shortest angle).
- `rng(seed)` → `() => number` in [0, 1), deterministic (mulberry32).
- `noise3(x, y, z)` simplex in about [-1, 1]; `fbm3(x, y, z, octaves = 4)`.

```ts
import { fbm3, rng } from '@wc3dev/core';
const r = rng(7);
const h = fbm3(x * 0.1, 0, z * 0.1) + r() * 0.01;
```
