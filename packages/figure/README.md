# @wc3dev/figure

Parametric humanoids for GPU-animated instanced crowds (one geometry, 11-part rig, `aSkin` surface flags; typed opts).

```ts
const geo = figureGeo(F => {
  F.torso({ col }); F.cuirass({ col: FIG_COL.steel, trim: FIG_COL.brass });
  F.hips({ col }); F.belt({}); F.neck({ col: skin }); F.head({ col: skin }); F.hat('kettle', { col: FIG_COL.steel });
  for (const s of [1, -1]) {
    F.pauldron(s, { col: FIG_COL.steel, trim: FIG_COL.brass });
    F.arm(s, { col, skin, glove: FIG_COL.leather, grip: true });
    F.leg(s, { col, skin, boot: FIG_COL.leather, bootH: 0.29 });
  }
  F.weapon('crossbow');
}, { lod: 0, lump: 0.04, ao: true }); // lod 1 / 2: distant crowds & shadow proxies; ao: baked occlusion (AoOpts)
```

Rig parts (`PART`): 0 torso, 1 head, 2/3 upper arm L/R, 4/5 thigh L/R, 6 weapon (`WEAPON_PART`, child of the right
forearm), 7/8 forearm + hand L/R, 9/10 shin + boot L/R, 11 cape; 11 pivots `FIG_PIV`, joint positions `JOINT`
(`F.J`), colours `FIG_COL` (`F.C`). `SKIN`: 0 cloth, 1 skin (veins), 2 emissive glow, 3 PBR metal, 4 leather / wood.
- Body: `torso`, `hips`, `neck`, `head({zombie, jaw, s, nose, ears, brow, beard, stubble, moustache})`, `hair`.
- Split limbs (overlapping rounded elbow / knee caps): `arm(side, {sleeve, glove, bracer, elbowPad, cuff, grip, claw})`,
  `leg(side, {pants, boot, bootH, bootSkin, kneePad, cuff})`, `hand`.
- Clothing & armor: `cuirass`, `tassets`, `coat`, `pauldron(side, {trim, lames})`, `bracer` (forearm), `knee` (shin),
  `gorget`, `skirt`, `belt`, `strap`, `pouch`, `collar`, `scarf`, `hat('kettle'|'brim'|'hood'|'cap')`, `wound`.
- `cape({lining, h, r0, r1, open, jag})`: own part, hinged at the shoulders, bent by `cape` / `capeWave` / `capePh`.
- Gear: `quiver`, `pack`, `weapon('crossbow'|'rifle'|'club', {ornate, glow})` at `J.hand(-1)` (`WEAPON_ANCHOR`).
- Primitives: `F.T`, `F.TC`, `F.B`, `F.D`, `F.box`, `F.beam`, `F.rag`, `F.put`, `F.fine(fn)` (skipped in LOD 1 / 2).
- Joints: `figureGeo(fn, { blend: true })` gives vertices near the neck, shoulders, elbows, hips and knees a second
  part (`aPart2`) so joints bend as one skin and skirts follow the thighs (`drape`; pose with `crowdPosition(piv,
  pose, { blend: true })`); `figureRig(build)` rescales bones, chest, hands, pauldrons (`FigureBuild`) with its `piv`.
- Import: `loadHumanoidGlb(bytes)` bakes a GLB (meshes merged, weapon by name, maps `HumanoidMaps`); `importFigure(geo,
  { h, weapon })` auto-rigs it (any scale, +Z, A / T / rest pose): fits joints (`HumanoidFit`), labels parts, lowers
  the arms, puts the weapon in the right hand, blends; `simplifyFigure(geo, ratio)`: shadow / far LOD (meshoptimizer).
- FK for pose tests (matches `crowdPosition`): `evalPosePoint(zeroPose(angles), FIG_PIV, part, p)`, `evalBlendedPoint`,
  `armClash` (m an upper arm sinks into the chest); `previewFigure(geo, piv, pose, view)`: CPU RGBA (`npm run shots`).

GPU crowds: `new Crowd(geo, mat, max, { shadow?: false | lowGeo })` (`.group` into the scene); per frame `begin()`,
fill `next` (x, y, z, yaw, s, ph, mode, mt, vr, r, g, b, b0..b3), `add()`, `end()`: one draw call; `positionNode =
crowdPosition(pivots, (A, anim) => …)` computes elbows, knees, shoulders, hips, torso, weapon recoil.
