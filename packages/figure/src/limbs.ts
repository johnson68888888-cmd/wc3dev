// Figure limbs: arms, hands and legs as one continuous tube each with the clothing boundary painted on.
import { lerp, noise3, smooth } from '@wc3dev/core';
import type { Rgb } from '@wc3dev/procgeo';
import type { Paint, Prims } from './prims.ts';
import { armPart, legPart } from './rig.ts';

export type ArmOpts = {
  /** sleeve colour */
  col: Rgb;
  /** skin colour */
  skin: Rgb;
  /** 'torn' = ragged edge at the elbow */
  sleeve?: 'long' | 'short' | 'none' | 'torn';
  glove?: Rgb | null;
  /** zombie fingers */
  claw?: boolean;
  /** thickness scale */
  r?: number;
  cuff?: Rgb | null;
  /** aSkin flag of the bare parts */
  skinFlag?: number;
  seed?: number;
};

/** Arm on side sx (+1 left): shoulder - elbow - wrist, then the hand. */
export function arm(F: Prims, sx: number, o: ArmOpts): void {
  const { col, skin, sleeve = 'long', glove = null, claw = false, r = 1, skinFlag: sk = 1, seed = 0 } = o;
  const P = armPart(sx);
  const sh = F.J.sh(sx);
  const el = F.J.el(sx);
  const wr = F.J.wr(sx);
  const cut = sleeve === 'long' ? -9 : sleeve === 'none' ? 9 : sleeve === 'short' ? el[1] + 0.12 : el[1] + 0.01;
  const jag = sleeve === 'torn' ? 0.04 : 0.008;
  const paint: Paint = (x, y, z) =>
    y + jag * noise3(x * 45 + seed, y * 45, z * 45) > cut ? [...col, 0] : [...skin, sk];
  const bare = sleeve === 'none';
  F.B(
    [0.056 * r, 0.05 * r, 0.06 * r],
    [sh[0] * 0.9, sh[1] - 0.02, sh[2]],
    P,
    bare ? skin : col,
    bare ? sk : 0,
    0.06,
    [10, 8],
  );
  F.TC(
    [[sh[0] * 0.98, sh[1] + 0.01, sh[2]], el, wr, [wr[0], wr[1] - 0.04, wr[2] + 0.004]],
    (t) =>
      r *
      (t < 0.45
        ? lerp(0.062, 0.046, t / 0.45)
        : 0.045 + 0.006 * Math.sin(Math.PI * Math.min(1, (t - 0.45) / 0.3)) - 0.012 * smooth(0.6, 1, t)),
    P,
    paint,
    { tub: 12, seed, cap1: false },
  );
  armTrim(F, sx, o, cut);
  hand(F, sx, { col: glove || skin, skin: glove ? 0 : sk, claw, r });
}

/** Ragged sleeve edge (short / torn sleeves) and the wrist cuff. */
function armTrim(F: Prims, sx: number, o: ArmOpts, cut: number): void {
  const { col, sleeve = 'long', r = 1, cuff = null, seed = 0 } = o;
  const P = armPart(sx);
  const el = F.J.el(sx);
  const wr = F.J.wr(sx);
  if (sleeve === 'short' || sleeve === 'torn') {
    const rag = {
      jag: sleeve === 'torn' ? 0.06 : 0.01,
      seg: 9,
      rows: 2,
      seed: seed + 5,
      rot: [0.03, 0, sx * 0.06],
    } as const;
    F.fine(() =>
      F.rag(0.06 * r, 0.064 * r, sleeve === 'torn' ? 0.07 : 0.05, [el[0] * 0.99, cut + 0.04, el[2]], P, col, rag),
    );
  }
  if (cuff) {
    const cuffOpts = { tub: 2, cap0: false, cap1: false, lump: 0.03 };
    F.T(
      [
        [wr[0], wr[1] + 0.07, wr[2]],
        [wr[0], wr[1] + 0.01, wr[2]],
      ],
      0.05 * r,
      P,
      cuff,
      0,
      cuffOpts,
    );
  }
}

export type HandOpts = { col: Rgb; skin?: number; claw?: boolean; r?: number };

export function hand(F: Prims, sx: number, o: HandOpts): void {
  const { col, skin = 1, claw = false, r = 1 } = o;
  const P = armPart(sx);
  const h = F.J.hand(sx);
  F.B([0.042 * r, 0.064 * r, 0.027 * r], h, P, col, skin, 0.08, [9, 7]);
  F.fine(() => {
    F.B([0.016 * r, 0.038 * r, 0.016 * r], [h[0] - sx * 0.008, h[1] + 0.01, h[2] + 0.032], P, col, skin, 0.05, [5, 4]);
    if (!claw) return;
    for (let i = -1; i <= 1; i++) {
      const pts = [
        [h[0] + i * 0.024, h[1] - 0.04, h[2]],
        [h[0] + i * 0.027, h[1] - 0.1, h[2] + 0.02],
        [h[0] + i * 0.028, h[1] - 0.13, h[2] + 0.055],
      ] as const;
      F.T(pts, (t) => 0.013 * (1 - 0.5 * t), P, col, skin, { tub: 4, rad: 5, lump: 0 });
    }
  });
}

export type LegOpts = {
  col: Rgb;
  skin: Rgb;
  pants?: 'long' | 'torn' | 'shorts' | 'none';
  /** null: bare foot */
  boot?: Rgb | null;
  /** boot shaft height above the ankle */
  bootH?: number;
  r?: number;
  seed?: number;
  cuff?: Rgb | null;
};

/** Leg on side sx (+1 left): hip - knee - ankle - into the foot, then the boot or bare foot. */
export function leg(F: Prims, sx: number, o: LegOpts): void {
  const { col, skin, pants = 'long', r = 1, seed = 0 } = o;
  const P = legPart(sx);
  const hp = F.J.hip(sx);
  const kn = F.J.kn(sx);
  const an = F.J.an(sx);
  const cut = pants === 'long' ? -9 : pants === 'none' ? 9 : pants === 'shorts' ? kn[1] + 0.14 : kn[1] - 0.07;
  const jag = pants === 'torn' ? 0.05 : 0.008;
  const paint: Paint = (x, y, z) =>
    y + jag * noise3(x * 40 + seed, y * 40, z * 40) > cut ? [...col, 0] : [...skin, 1];
  F.TC(
    [[hp[0], hp[1] + 0.02, hp[2]], kn, an, [an[0], 0.035, an[2] + 0.015]],
    (t) =>
      r *
      (t < 0.5
        ? lerp(0.08, 0.056, t / 0.5)
        : 0.056 + 0.008 * Math.sin(Math.PI * Math.min(1, (t - 0.5) / 0.3)) - 0.014 * smooth(0.75, 1, t)),
    P,
    paint,
    { tub: 14, seed, cap1: false },
  );
  if (pants === 'torn' || pants === 'shorts') {
    const rag = { jag: pants === 'torn' ? 0.07 : 0.015, seg: 9, rows: 2, seed: seed + 9 };
    F.fine(() =>
      F.rag(0.064 * r, 0.068 * r, pants === 'torn' ? 0.08 : 0.05, [kn[0], cut + 0.05, kn[2] + 0.005], P, col, rag),
    );
  }
  foot(F, sx, o);
}

function foot(F: Prims, sx: number, o: LegOpts): void {
  const { skin, boot = F.C.dark, bootH = 0.12, r = 1, cuff = null } = o;
  const P = legPart(sx);
  const an = F.J.an(sx);
  if (cuff) {
    const cuffOpts = { tub: 2, lump: 0.03, cap0: false, cap1: false };
    F.T(
      [
        [an[0], an[1] + bootH + 0.05, an[2]],
        [an[0], an[1] + bootH - 0.02, an[2]],
      ],
      0.055 * r,
      P,
      cuff,
      0,
      cuffOpts,
    );
  }
  if (!boot) {
    F.B([0.046 * r, 0.04, 0.11], [an[0], 0.04, an[2] + 0.045], P, skin, 1, 0.12, [8, 6]);
    return;
  }
  if (bootH > 0.05) {
    const shaftOpts = { tub: 3, lump: 0.03, cap0: false };
    F.T(
      [
        [an[0], an[1] + bootH, an[2]],
        [an[0], 0.05, an[2] + 0.008],
      ],
      0.051 * r,
      P,
      boot,
      0,
      shaftOpts,
    );
  }
  F.B([0.056 * r, 0.05, 0.122], [an[0], 0.05, an[2] + 0.045], P, boot, 0, 0.05, [10, 7]);
  F.fine(() => F.box(0.11 * r, 0.024, 0.24, [an[0], 0.012, an[2] + 0.045], P, F.C.dark));
}
