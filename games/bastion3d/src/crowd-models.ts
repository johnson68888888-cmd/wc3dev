// Crowd figure geometry: zombie variants (walkers, runner, fatty) and soldiers (ranger, sniper), built with @wc3dev/figure.
import type * as THREE from 'three';
import { FIG_COL, FIG_PIV, type Figure, figureGeo } from '@wc3dev/figure';
import type { Rgb, Vec3 } from '@wc3dev/procgeo';

export const ZPIV = FIG_PIV;
export const SPIV = FIG_PIV;
const ZK: Record<string, Rgb> = {
  shirt: [0.13, 0.11, 0.085],
  coat: [0.085, 0.07, 0.058],
  shirt2: [0.075, 0.085, 0.1],
  pants: [0.055, 0.055, 0.065],
  pants2: [0.09, 0.075, 0.05],
  hair: [0.03, 0.025, 0.02],
};
// walker A: torn shirt, one bare arm, a lost shoe
const walkerA = (F: Figure): void => {
  const sk = FIG_COL.zskin,
    C = FIG_COL;
  F.torso({ col: ZK.shirt, hunch: 0.15 });
  F.skirt({ col: ZK.shirt, y0: 1.04, h: 0.1, r0: 0.18, r1: 0.2, jag: 0.09, seed: 1 });
  F.fine(() => F.B([0.075, 0.09, 0.045], [0.09, 1.12, 0.105], 0, sk, 1, 0.15, [8, 6]));
  F.hips({ col: ZK.pants });
  F.belt({ buckle: null });
  F.neck({ col: sk });
  F.head({ col: sk, zombie: true, jaw: 0.02 });
  F.hair({ col: ZK.hair, style: 'tufts', seed: 2 });
  F.wound({ p: [0.1, 1.2, 0.12] });
  F.wound({ p: [-0.06, 1.5, 0.08], s: 0.6 });
  F.arm(1, { col: ZK.shirt, skin: sk, sleeve: 'torn', claw: true, seed: 3 });
  F.arm(-1, { col: ZK.shirt, skin: sk, sleeve: 'none', claw: true, seed: 4 });
  F.leg(1, { col: ZK.pants, skin: sk, pants: 'torn', boot: C.dark, bootH: 0, seed: 5 });
  F.leg(-1, { col: ZK.pants, skin: sk, pants: 'long', boot: null, seed: 6 });
};
// walker B: townsman in a ragged long coat
const walkerB = (F: Figure): void => {
  const sk = FIG_COL.zskinPale,
    C = FIG_COL;
  F.torso({ col: ZK.coat, hunch: 0.15, w: 0.205 });
  F.fine(() => F.B([0.06, 0.2, 0.03], [0, 1.26, 0.115], 0, ZK.shirt2, 0, 0.08, [8, 8]));
  F.skirt({ col: ZK.coat, y0: 1.02, h: 0.38, r0: 0.19, r1: 0.24, open: 0.9, jag: 0.12, seed: 8 });
  F.hips({ col: ZK.pants2 });
  F.neck({ col: sk });
  F.head({ col: sk, zombie: true, jaw: 0.035 });
  F.hair({ col: ZK.hair, style: 'short' });
  F.collar({ col: ZK.coat, y: 1.45 });
  F.wound({ p: [-0.14, 1.36, 0.08], s: 0.8 });
  F.arm(1, { col: ZK.coat, skin: sk, sleeve: 'long', claw: true, seed: 9 });
  F.arm(-1, { col: ZK.coat, skin: sk, sleeve: 'torn', claw: true, seed: 10 });
  F.leg(1, { col: ZK.pants2, skin: sk, pants: 'long', boot: C.leather, bootH: 0.1, seed: 11 });
  F.leg(-1, { col: ZK.pants2, skin: sk, pants: 'torn', boot: C.leather, bootH: 0.0, seed: 12 });
};
// runner: lean, shirtless, ribs showing, bare feet
const runnerB = (F: Figure): void => {
  const sk = FIG_COL.zskinPale,
    rib: Rgb = [0.1, 0.11, 0.08];
  F.torso({ col: sk, skin: 1, w: 0.18, d: 0.115, chest: 0.05, lump: 0.09 });
  F.fine(() => {
    for (let i = 0; i < 4; i++)
      for (const sx of [-1, 1])
        F.T(
          [
            [sx * 0.05, 1.33 - i * 0.055, 0.115],
            [sx * 0.13, 1.3 - i * 0.055, 0.08],
            [sx * 0.17, 1.25 - i * 0.05, 0.0],
          ],
          0.009,
          0,
          rib,
          1,
          { tub: 4, rad: 4, lump: 0 },
        );
  });
  F.hips({ col: ZK.pants2, w: 0.17 });
  F.neck({ col: sk, r: 0.05 });
  F.head({ col: sk, zombie: true, jaw: 0.05 });
  F.hair({ col: ZK.hair, style: 'tufts', seed: 7 });
  F.wound({ p: [-0.08, 1.15, 0.11], s: 1.2 });
  F.wound({ p: [0.12, 1.35, -0.1], s: 0.9 });
  F.arm(1, { col: sk, skin: sk, sleeve: 'none', claw: true, r: 0.9, seed: 13 });
  F.arm(-1, { col: sk, skin: sk, sleeve: 'none', claw: true, r: 0.9, seed: 14 });
  F.leg(1, { col: ZK.pants2, skin: sk, pants: 'shorts', boot: null, r: 0.92, seed: 15 });
  F.leg(-1, { col: ZK.pants2, skin: sk, pants: 'torn', boot: null, r: 0.92, seed: 16 });
};
/** Rig pivots of the fatty (wider shoulders and hips than FIG_PIV). */
export const FPIV: Vec3[] = [
  [0, 1.05, 0],
  [0, 1.75, 0.15],
  [0.5, 1.6, 0],
  [-0.5, 1.6, 0],
  [0.21, 0.9, 0],
  [-0.21, 0.9, 0],
];
/** Torn overalls of the fatty. */
const OVERALLS: Rgb = [0.07, 0.08, 0.1];
// fatty: bloated body with glowing pustules, torn overalls and straps, tiny head
const fattyBody = (F: Figure): void => {
  const sk = FIG_COL.zskin,
    C = FIG_COL,
    ov = OVERALLS,
    { B, T } = F;
  B([0.5, 0.55, 0.45], [0, 1.28, 0.03], 0, sk, 1, 0.15, [22, 16]);
  B([0.42, 0.38, 0.38], [0, 1.02, 0.17], 0, sk, 1, 0.12, [18, 12]);
  F.rag(0.47, 0.5, 0.34, [0, 1.02, 0.04], 0, ov, { jag: 0.12, sz: 0.95, seed: 3, seg: 16 });
  B([0.46, 0.2, 0.4], [0, 0.88, 0.04], 0, ov, 0, 0.2, [14, 9]);
  F.fine(() => {
    for (const sx of [-1, 1])
      T(
        [
          [sx * 0.22, 1.0, 0.5],
          [sx * 0.28, 1.45, 0.42],
          [sx * 0.33, 1.72, 0.1],
          [sx * 0.3, 1.6, -0.35],
          [sx * 0.24, 1.1, -0.42],
        ],
        0.035,
        0,
        C.leather,
        0,
        { tub: 14, rad: 4, lump: 0, sz: 0.4 },
      );
  });
  for (let k = 0; k < 7; k++) {
    const a = k * 1.1,
      y = 1.3 + 0.25 * Math.sin(k * 2.3);
    B([0.055, 0.055, 0.05], [Math.sin(a) * 0.4, y, -0.3 - 0.08 * Math.cos(k)], 0, C.white, 2, 0.1, [7, 5]);
  }
  F.wound({ p: [0.25, 1.15, 0.42], s: 2 });
  F.head({ col: sk, p: [0, 1.86, 0.24], s: 1.45, zombie: true, jaw: 0.03, ears: false });
};
function fattyArm(F: Figure, sx: number): void {
  const sk = FIG_COL.zskin;
  const { B, T } = F;
  const part = sx > 0 ? 2 : 3;
  B([0.2, 0.17, 0.19], [sx * 0.48, 1.66, 0], part, sk, 1, 0.15, [12, 9]);
  T(
    [
      [sx * 0.5, 1.64, 0],
      [sx * 0.56, 1.2, 0.02],
    ],
    0.16,
    part,
    sk,
    1,
    { tub: 8, rad: 10 },
  );
  T(
    [
      [sx * 0.56, 1.22, 0.02],
      [sx * 0.57, 0.75, 0.05],
    ],
    0.14,
    part,
    sk,
    1,
    { tub: 8, rad: 10 },
  );
  F.fine(() =>
    T(
      [
        [sx * 0.565, 1.02, 0.03],
        [sx * 0.567, 0.9, 0.04],
      ],
      0.15,
      part,
      [0.3, 0.28, 0.22],
      0,
      { tub: 3, rad: 10, lump: 0.25, cap0: false, cap1: false },
    ),
  );
  B([0.12, 0.13, 0.1], [sx * 0.57, 0.66, 0.06], part, sk, 1, 0.2, [10, 8]);
  F.fine(() => {
    for (let i = -1; i <= 1; i++)
      T(
        [
          [sx * 0.57 + i * 0.05, 0.56, 0.08],
          [sx * 0.57 + i * 0.055, 0.47, 0.12],
          [sx * 0.57 + i * 0.056, 0.44, 0.17],
        ],
        (t) => 0.025 * (1 - 0.5 * t),
        part,
        sk,
        1,
        { tub: 3, rad: 5, lump: 0 },
      );
  });
}
function fattyLeg(F: Figure, sx: number): void {
  const sk = FIG_COL.zskin;
  const C = FIG_COL;
  const ov = OVERALLS;
  const { B, T } = F;
  const lp = sx > 0 ? 4 : 5;
  T(
    [
      [sx * 0.21, 0.95, 0],
      [sx * 0.22, 0.5, 0.02],
      [sx * 0.21, 0.1, 0],
    ],
    (t) => 0.17 - 0.04 * t,
    lp,
    ov,
    0,
    { tub: 8, rad: 10 },
  );
  B([0.11, 0.065, 0.17], [sx * 0.21, 0.05, 0.06], lp, sx > 0 ? C.dark : sk, sx > 0 ? 0 : 1, 0.1, [8, 6]);
}
const fattyB = (F: Figure): void => {
  fattyBody(F);
  for (const sx of [-1, 1]) {
    fattyArm(F, sx);
    fattyLeg(F, sx);
  }
};
// soldiers: shared faction look = red scarf, brass, leather gloves and tall boots
const SK: Record<string, Rgb> = {
  navy: [0.06, 0.09, 0.18],
  trim: [0.32, 0.22, 0.07],
  pants: [0.13, 0.11, 0.085],
  scarf: [0.42, 0.05, 0.03],
  coat: [0.17, 0.12, 0.065],
  hat: [0.07, 0.05, 0.035],
  roll: [0.2, 0.18, 0.12],
};
const rangerB = (F: Figure): void => {
  const C = FIG_COL,
    sk = C.skin;
  F.torso({ col: SK.navy, w: 0.19, h: 0.27, d: 0.125 });
  F.skirt({ col: SK.navy, y0: 1.0, h: 0.28, r0: 0.18, r1: 0.23, open: 0.55, jag: 0.015, seed: 2 });
  F.hips({ col: SK.pants });
  F.belt({});
  F.strap({ sx: 1 });
  F.fine(() => {
    F.pouch({ p: [0.12, 0.97, 0.13] });
    F.pouch({ p: [-0.17, 0.97, 0.07] });
  });
  F.neck({ col: sk });
  F.scarf({ col: SK.scarf });
  F.head({ col: sk });
  F.hat('kettle', { col: C.steel, col2: C.brass });
  F.quiver({});
  for (const s of [1, -1]) {
    F.arm(s, { col: SK.navy, skin: sk, glove: C.leather, cuff: SK.trim });
    F.leg(s, { col: SK.pants, skin: sk, boot: C.leather, bootH: 0.27, cuff: SK.trim });
  }
  F.weapon('crossbow');
};
const sniperB = (F: Figure): void => {
  const C = FIG_COL,
    sk = C.skin;
  F.torso({ col: SK.coat, w: 0.195, h: 0.27, d: 0.13 });
  F.skirt({ col: SK.coat, y0: 1.02, h: 0.5, r0: 0.19, r1: 0.26, open: 0.7, jag: 0.03, seed: 4 });
  F.hips({ col: SK.pants });
  F.belt({});
  F.strap({ sx: -1, col: C.leather });
  F.collar({ col: SK.coat, y: 1.46 });
  F.neck({ col: sk });
  F.scarf({ col: SK.scarf });
  F.head({ col: sk });
  F.hat('brim', { col: SK.hat, col2: SK.scarf });
  F.pack({ roll: SK.roll });
  for (const s of [1, -1]) {
    F.arm(s, { col: SK.coat, skin: sk, glove: C.leather });
    F.leg(s, { col: SK.pants, skin: sk, boot: C.leather, bootH: 0.3 });
  }
  F.weapon('rifle');
};
/** Zombie variants per type (walker, runner, fatty): full, far-LOD and distant-LOD geometry. */
export const ZGEO: { hi: THREE.BufferGeometry; lo: THREE.BufferGeometry; lo2: THREE.BufferGeometry }[][] = [
  [walkerA, walkerB],
  [runnerB],
  [fattyB],
].map((vs) =>
  vs.map((b) => ({
    hi: figureGeo(b, { lump: 0.08 }),
    lo: figureGeo(b, { lod: 1, lump: 0.08 }),
    lo2: figureGeo(b, { lod: 2, lump: 0.08 }),
  })),
);
export const rangerGeo = figureGeo(rangerB);
export const sniperGeo = figureGeo(sniperB);
