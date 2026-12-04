# @wc3dev/rts

RTS building blocks. So far: the placement preview (real model + green / red glow + footprint cells).

```ts
import { PlacementGhost } from '@wc3dev/rts';
const ghost = new PlacementGhost(scene, { time: uniforms.uTime }); // each frame while placing:
ghost.begin();
ghost.model(key, () => makeModel(key), x, z, ok); // cached real model + glowing overlay
ghost.inst(key, geo, mat, x, z, ok, ry); // instanced copies (wall drag lines)
ghost.cell(cx, cz, 1, cellOk); // footprint squares, red where blocked
ghost.end(); // ghost.hide() when placement ends
```
