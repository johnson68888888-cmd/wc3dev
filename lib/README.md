# web/lib — shared Three.js building blocks

Plain scripts (no import/export). A page's build concatenates them, in this order, into the same
`<script type="module">` before its own sources, after `import * as THREE` and
`import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'`.
See `web/bastion3d/build.js` (`LIBS = ['procgeo', 'kit', 'figure', 'ghost', 'snap']`).

| file | needs | what |
|---|---|---|
| procgeo.js | THREE, mergeGeometries, mergeVertices | math, noise, procedural geometry |
| kit.js | procgeo | buildings and props from parts, merged per material |
| figure.js | procgeo | humanoids for GPU-animated instanced crowds |
| ghost.js | THREE | RTS placement preview (real model + green/red glow + footprint cells) |
| snap.js | fetch, web/serve.js | dev: save the canvas to `web/.snaps/<name>.png` |

## procgeo.js
- Math: `V3`, `clamp`, `smooth(a, b, x)`, `lerp`, `TAU`, `rng(seed)` (seeded 0..1), `angDiff`.
- Noise: `noise3(x, y, z)` simplex, `fbm3(x, y, z, octaves)`.
- `tubeGeo(points, radiusFn(t), {tub, rad, lump, freq, sx, sz, cap0, cap1, e, ridge, rf, seed})` — tube along a
  Catmull-Rom spine; `e` = cap length as a fraction of the whole tube (keep small on long limbs, or `cap1:false`
  and end the tube inside another part).
- `blobGeo(deformFn(v), w, h)` deformed sphere; `lumpy(sx, sy, sz, amt, freq, seed)` ready-made deform.
- `roughBox(w, h, d, amt, seg, seed)` noisy box; `prismGeo(w, h, d, over)` solid gable prism;
  `beamGeo(a, b, w, h, amt)` box stretched between two points; `ragGeo(r0, r1, h, {jag, open, sz, flare, seed})`
  two-sided hanging shell (skirts, coat tails, torn sleeves); `twoSided(geo, inset)`.
- `xf(geo, pos, rot, scale)` transformed copy (drops uv); `merge(geos)`.
- Crowd tagging: `tag(geo, part, rgb, skin)` and `tagBy(geo, part, (x, y, z) => [r, g, b, skin])` add
  `color`, `aPart`, `aSkin` attributes.
- Scene helpers (boss style rigs): `add(parent, geo, mat, p, r, s)`, `joint(parent, p)`, `spike`, `cone`.

## kit.js
```js
const k = Kit({ wood, planks, stone, rock, plaster, roof, thatch, bark, dark, glow, metal, cloth, burlap });
k.foundation({ w: 2.8, d: 2.5, h: 0.4 });                         // ring of irregular stone blocks
k.walls({ w: 2.4, d: 2.1, h: 1.6, y: 0.4, mat: 'plaster' });     // infill + timber frame + braces
k.gable({ w: 2.4, d: 2.1, h: 1.5, y: 2.0, mat: 'thatch', end: 'plaster' });   // ridge along z; ry rotates
k.door({ p: [-0.45, 0.4, 1.06], w: 0.7, h: 1.25 }); k.window({ p: [0.55, 1.35, 1.06] });
const group = k.build();          // or k.merged() -> [{ mat, geo }] to cache and share geometry
```
Materials are palette keys or THREE.Material objects. Front = +z, `ry` turns a part, `p` for openings is a
point on the wall surface. Parts: primitives `box cyl cone roof beam geo put`; structure `foundation walls gable
hip crenels ladder`; openings `window door chimney`; props `barrel crate sack logs lantern banner wheel stake`.
`stakeGeo(h, r, seed, tip)` for palisades.

## figure.js
```js
const geo = figureGeo(F => {
  F.torso({ col }); F.hips({ col }); F.belt({}); F.neck({ col: skin }); F.head({ col: skin });
  F.hat('kettle', { col: FIG_COL.steel });
  for (const s of [1, -1]) { F.arm(s, { col, skin, sleeve: 'long', glove: FIG_COL.leather }); F.leg(s, { col, skin, boot: FIG_COL.leather, bootH: 0.27 }); }
  F.weapon('crossbow');
}, { lod: false, lump: 0.04 });
```
Rig parts 0 torso, 1 head, 2/3 left/right arm, 4/5 left/right leg, 6 weapon (follows the right arm);
pivots `FIG_PIV`; facing +z, 1.75 m tall. `aSkin`: 0 cloth, 1 skin (veins), 2 glowing eyes.
- Body: `torso({w, h, d, hunch, belly, chest})`, `hips`, `neck`, `head({zombie, jaw, s, nose, ears})`,
  `hair({style: 'short'|'long'|'tufts'})`.
- Limbs (one continuous tube each, boundary painted on): `arm(side, {sleeve: 'long'|'short'|'none'|'torn',
  glove, claw, cuff, r})`, `leg(side, {pants: 'long'|'torn'|'shorts'|'none', boot, bootH, cuff, r})`, `hand`.
- Clothing / gear: `skirt({y0, h, r0, r1, jag, open})`, `belt`, `strap`, `pouch`, `collar`, `scarf`,
  `hat('kettle'|'brim'|'hood'|'cap')`, `quiver`, `pack({roll})`, `weapon('crossbow'|'rifle'|'club')`, `wound`.
- Raw primitives for custom bodies: `F.T`, `F.TC`, `F.B`, `F.D`, `F.box`, `F.beam`, `F.rag`, `F.fine(fn)` (skipped in LOD).
- Weapons are modelled hanging down the right arm (muzzle -y); rotating the arm forward ~1.5 rad aims them.
The animation shader is game side (bastion3d `crowdMat` / `Crowd` in `src/00_util.js`, `src/04_models.js`).

## ghost.js
```js
const ghost = PlacementGhost(scene, { time: uniforms.uTime });   // each frame while placing:
ghost.begin();
ghost.model(key, () => makeModel(key), x, z, ok);       // cached real model + glowing overlay
ghost.inst(key, geo, mat, x, z, ok, ry);                // instanced copies (wall drag lines)
ghost.cell(cx, cz, 1, cellOk);                          // footprint squares, red where blocked
ghost.end();      // ghost.hide() when placement ends
```

## snap.js (dev)
`await devSnap(renderer.domElement, 'name')` → `web/.snaps/name.png` through `POST /__snap` of `web/serve.js`.
Use it instead of pane screenshots: full canvas resolution, works while the browser pane is hidden.
