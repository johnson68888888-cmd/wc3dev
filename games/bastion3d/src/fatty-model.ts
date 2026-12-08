// Fatty zombie figure: bloated body with pustules, torn overalls and straps, wide rig pivots (FPIV).
import { FIG_COL, FIG_PIV, type Figure, PART } from '@wc3dev/figure';
import type { Rgb, Vec3 } from '@wc3dev/procgeo';

/** Rig pivots of the fatty (wider shoulders, hips, elbows and knees than FIG_PIV). */
export const FPIV: Vec3[] = [
  [0, 1.05, 0],
  [0, 1.75, 0.15],
  [0.5, 1.6, 0],
  [-0.5, 1.6, 0],
  [0.21, 0.9, 0],
  [-0.21, 0.9, 0],
  [0.56, 1.2, 0.02],
  [-0.56, 1.2, 0.02],
  [0.22, 0.5, 0.02],
  [-0.22, 0.5, 0.02],
  [-0.57, 0.66, 0.06],
];
/** Torn overalls of the fatty. */
const OVERALLS: Rgb = [0.07, 0.08, 0.1];
// fatty: bloated body with glowing pustules, torn overalls and straps, tiny head
export const fattyBody = (F: Figure): void => {
  const sk = FIG_COL.zskin;
  const C = FIG_COL;
  const ov = OVERALLS;
  const { B, T } = F;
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
    const a = k * 1.1;
    const y = 1.3 + 0.25 * Math.sin(k * 2.3);
    B([0.055, 0.055, 0.05], [Math.sin(a) * 0.4, y, -0.3 - 0.08 * Math.cos(k)], 0, C.white, 2, 0.1, [7, 5]);
  }
  F.wound({ p: [0.25, 1.15, 0.42], s: 2 });
  F.head({ col: sk, p: [0, 1.86, 0.24], s: 1.45, zombie: true, jaw: 0.03, ears: false });
};
function fattyClaws(F: Figure, sx: number, fore: number, sk: Rgb): void {
  for (let i = -1; i <= 1; i++) {
    F.T(
      [
        [sx * 0.57 + i * 0.05, 0.56, 0.08],
        [sx * 0.57 + i * 0.055, 0.47, 0.12],
        [sx * 0.57 + i * 0.056, 0.44, 0.17],
      ],
      (t) => 0.025 * (1 - 0.5 * t),
      fore,
      sk,
      1,
      { tub: 3, rad: 5, lump: 0 },
    );
  }
}

export function fattyArm(F: Figure, sx: number): void {
  const sk = FIG_COL.zskin;
  const { B, T } = F;
  const part = sx > 0 ? PART.armL : PART.armR;
  const fore = sx > 0 ? PART.forearmL : PART.forearmR;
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
    fore,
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
      fore,
      [0.3, 0.28, 0.22],
      0,
      { tub: 3, rad: 10, lump: 0.25, cap0: false, cap1: false },
    ),
  );
  B([0.12, 0.13, 0.1], [sx * 0.57, 0.66, 0.06], fore, sk, 1, 0.2, [10, 8]);
  F.fine(() => fattyClaws(F, sx, fore, sk));
}
export function fattyLeg(F: Figure, sx: number): void {
  const sk = FIG_COL.zskin;
  const C = FIG_COL;
  const ov = OVERALLS;
  const { B, T } = F;
  const lp = sx > 0 ? PART.legL : PART.legR;
  const sp = sx > 0 ? PART.shinL : PART.shinR;
  T(
    [
      [sx * 0.21, 0.95, 0],
      [sx * 0.22, 0.5, 0.02],
    ],
    (t) => 0.17 - 0.025 * t,
    lp,
    ov,
    0,
    { tub: 4, rad: 9 },
  );
  T(
    [
      [sx * 0.22, 0.5, 0.02],
      [sx * 0.21, 0.1, 0],
    ],
    (t) => 0.145 - 0.02 * t,
    sp,
    ov,
    0,
    { tub: 4, rad: 9 },
  );
  B([0.11, 0.065, 0.17], [sx * 0.21, 0.05, 0.06], sp, sx > 0 ? C.dark : sk, sx > 0 ? 0 : 1, 0.1, [8, 6]);
}
/** The fatty figure (rig pivots FPIV). */
export const fattyB = (F: Figure): void => {
  fattyBody(F);
  for (const sx of [-1, 1]) {
    fattyArm(F, sx);
    fattyLeg(F, sx);
  }
};

/** Moves the parts added since `from` so the fatty pivot `a` lands on the walker pivot `b`, scaled by `s` about it. */
function refit(F: Figure, from: number, a: Vec3, b: Vec3, s: Vec3): void {
  for (let k = from; k < F.parts.length; k++)
    F.parts[k].translate(-a[0], -a[1], -a[2]).scale(s[0], s[1], s[2]).translate(b[0], b[1], b[2]);
}

/** Fatty body, arms and legs scaled onto the walker rig (FIG_PIV): body, arms and legs each × their scale. */
export function fattyOnWalker(F: Figure, body: Vec3, arm: Vec3, leg: Vec3): void {
  let k = F.parts.length;
  fattyBody(F);
  refit(F, k, FPIV[PART.torso], FIG_PIV[PART.torso], body);
  for (const sx of [-1, 1]) {
    const pa = sx > 0 ? PART.armL : PART.armR;
    const pl = sx > 0 ? PART.legL : PART.legR;
    k = F.parts.length;
    fattyArm(F, sx);
    refit(F, k, FPIV[pa], FIG_PIV[pa], arm);
    k = F.parts.length;
    fattyLeg(F, sx);
    refit(F, k, FPIV[pl], FIG_PIV[pl], leg);
  }
}
