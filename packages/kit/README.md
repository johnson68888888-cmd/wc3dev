# @wc3dev/kit

Buildings and props from parts, merged into one mesh per material (strict TS; option types exported).

```js
const k = new Kit({ wood, planks, stone, rock, plaster, roof, thatch, bark, dark, glow, metal, cloth, burlap });
k.foundation({ w: 2.8, d: 2.5, h: 0.4 });                         // ring of irregular stone blocks
k.walls({ w: 2.4, d: 2.1, h: 1.6, y: 0.4, mat: 'plaster' });     // infill + timber frame + braces
k.gable({ w: 2.4, d: 2.1, h: 1.5, y: 2.0, mat: 'thatch', end: 'plaster' });   // ridge along z; ry rotates
k.door({ p: [-0.45, 0.4, 1.06], w: 0.7, h: 1.25 }); k.window({ p: [0.55, 1.35, 1.06] });
const group = k.build();          // or k.merged() -> [{ mat, geo }] to cache and share geometry
```
Materials (`MatRef`) are palette keys or THREE.Material objects; `k.or('metal', 'wood')` picks an optional key.
Front = +z, `ry` turns a part, `p` for openings is a point on the wall surface. Parts: primitives
`box cyl cone roof beam geo put`; structure `foundation walls gable hip crenels ladder`; openings
`window door chimney`; props `barrel crate sack logs lantern banner wheel stake`.
`stakeGeo(h, r, seed, tip?)`: the bare stake geometry (base at y = 0) for instanced palisades.
