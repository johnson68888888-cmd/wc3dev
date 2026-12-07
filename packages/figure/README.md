# @wc3dev/figure

Parametric humanoids for GPU-animated instanced crowds (one merged geometry, rig part per vertex). Strict TS;
every part's option bag has an exported type.

```ts
const geo = figureGeo(F => {
  F.torso({ col }); F.hips({ col }); F.belt({}); F.neck({ col: skin }); F.head({ col: skin });
  F.hat('kettle', { col: FIG_COL.steel });
  for (const s of [1, -1]) {
    F.arm(s, { col, skin, sleeve: 'long', glove: FIG_COL.leather });
    F.leg(s, { col, skin, boot: FIG_COL.leather, bootH: 0.27 });
  }
  F.weapon('crossbow');
}, { lod: 0, lump: 0.04 }); // lod 1 / 2: distant crowds
```
Rig parts 0 torso, 1 head, 2/3 left/right arm, 4/5 left/right leg, 6 weapon (follows the right arm);
pivots `FIG_PIV`, joint positions `F.J`, colours `FIG_COL` (`F.C`); facing +z, 1.75 m tall.
`aSkin`: 0 cloth, 1 skin (veins), 2 glowing eyes.
- Body: `torso({w, h, d, hunch, belly, chest})`, `hips`, `neck`, `head({zombie, jaw, s, nose, ears})`,
  `hair({style: 'short'|'long'|'tufts'})`.
- Limbs (one continuous tube each, boundary painted on): `arm(side, {sleeve: 'long'|'short'|'none'|'torn',
  glove, claw, cuff, r})`, `leg(side, {pants: 'long'|'torn'|'shorts'|'none', boot, bootH, cuff, r})`, `hand`.
- Clothing / gear: `skirt({y0, h, r0, r1, jag, open})`, `belt`, `strap`, `pouch`, `collar`, `scarf`,
  `hat('kettle'|'brim'|'hood'|'cap')`, `quiver`, `pack({roll})`, `weapon('crossbow'|'rifle'|'club')`, `wound`.
- Raw primitives for custom bodies (arrow properties, safe to destructure): `F.T`, `F.TC`, `F.B`, `F.D`, `F.box`,
  `F.beam`, `F.rag`, `F.put`, `F.fine(fn)` (skipped in LOD).
- Armour: `cape({lining, h, r0, r1, open, jag})` (rig part 7, hinged at the back of the shoulders, bent by the pose's
  `cape` / `capeWave` / `capePh`), `pauldron(side, {trim, lames})`, `bracer(side, {strap})`, `knee(side)`, `gorget`.
- Weapons are modelled hanging down the right arm (muzzle -y, `WEAPON_PART`); rotating the arm forward ~1.5 rad aims
  them. Surface flags: most parts take `skin` (`gloveSkin`, `bootSkin`); games may define more classes than 0–2.

GPU crowds: `new Crowd(geo, mat, max, { shadow?: false | lowGeo })` (`.group` into the scene); per frame
`begin()`, per member fill `next` (x, y, z, yaw, s, ph, mode, mt, vr, r, g, b) and `add()`, `end()`: one draw call.
Its material's `positionNode = crowdPosition(pivots, (A, { ph, mode, mt, vr }) => A.legL.assign(sin(ph)) …)`:
the game's gaits assign `PoseAngles` (legs, arms, elbows, knees, lean, roll, head, fall, sink, cape) from the members'
inputs; forearms (with the weapon) and shins bend softly at the elbow / knee (pivots 6 / 7, default `JOINT`).
`strideKnees(A, ph, swing, base)` folds each knee while its leg swings forward.
