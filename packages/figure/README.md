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

Rig parts (`PART`): 0 torso (pelvis below the waist pivot leans less), 1 head, 2/3 upper arm L/R, 4/5 thigh L/R,
6 weapon (`WEAPON_PART`), 7/8 forearm + hand, 9/10 shin + boot, 11 cape, 12/13 shoulder plate (half the arm's swing);
11 pivots `FIG_PIV`, joints `JOINT` (`F.J`), colours `FIG_COL` (`F.C`). `SKIN` 0-4: cloth, skin, glow, metal, leather.
- Body: `torso`, `hips`, `neck`, `head({zombie, jaw, s, nose, ears, brow, beard, stubble, moustache})`, `hair`.
- Primitives `F.T` `F.TC` `F.B` `F.D` `F.box` `F.beam` `F.rag` `F.put`, `F.fine(fn)` (skipped in LOD 1 / 2). Limbs:
  `arm(side, {sleeve, glove, bracer, elbowPad, cuff, grip, claw})`,
  `leg(side, {pants, boot, bootH, bootSkin, kneePad, cuff})`, `hand`.
- Clothing & armor: `cuirass`, `tassets`, `coat`, `pauldron(side, {trim, lames})`, `bracer` (forearm), `knee` (shin),
  `gorget`, `skirt`, `belt`, `strap`, `pouch`, `collar`, `scarf`, `hat('kettle'|'brim'|'hood'|'cap')`, `wound`.
- `cape({lining, h, r0, r1, open, jag})`: own part bent by `cape` / `capeWave` / `capePh`. Gear: `quiver`, `pack`,
  `weapon('crossbow'|'rifle'|'club', {ornate, glow})` at `J.hand(-1)` (`WEAPON_ANCHOR`).
- Joints: `figureGeo(fn, { blend: true })` gives joint vertices a second part (`aPart2`) so they bend as one skin and
  skirts follow the thighs; `figureRig(build)` rescales bones, chest, hands, pauldrons (`FigureBuild`) with its `piv`.
- Plate kit `armorKit` (bevelled layered shells painted by a `KitLook`; `CuirassKit`, `PauldronKit`, `HelmKit`,
  `SwordKit`, `Paint3`): `chestPlate`, `neckGuard`, `skullBelt`, `skull`, `thighLames`, `tabard`, `spikedPauldron`,
  `rerebrace`, `vambrace`, `cuisse`, `kneeCop`, `greave`, `sabaton`, `greatHelm`, `greatsword`, `plate`, `boneSpike`,
  `horn`; `shellGeo(ShellOpts)` -> `Shell` (profile × azimuth patch, outline, ridge, bump, bevelled rim, `lite`).
- FK for pose tests (matches `crowdPosition`): `evalPosePoint(zeroPose(angles), FIG_PIV, part, p)`, `evalBlendedPoint`,
  `armClash` (m an upper arm sinks into the chest); `previewFigure(geo, piv, pose, view)`: CPU RGBA (`npm run shots`).

GPU crowds: `new Crowd(geo, mat, max, { shadow?: false | lowGeo })` (`.group` into the scene); per frame `begin()`,
fill `next` (x, y, z, yaw, s, ph, mode, mt, vr, r, g, b, b0..b3), `add()`, `end()`: one draw call; `positionNode =
crowdPosition(pivots, (A, anim) => …)` computes elbows, knees, shoulders, hips, torso, weapon recoil.
