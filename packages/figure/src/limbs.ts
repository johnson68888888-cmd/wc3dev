// Figure limbs: arms, hands and legs as one continuous tube each with the clothing boundary painted on.
import { lerp, noise3, smooth } from '@wc3dev/core';
import type { Rgb, Vec3 } from '@wc3dev/procgeo';
import type * as THREE from 'three/webgpu';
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
  /** aSkin flag of the bare parts, and of the glove */
  skinFlag?: number;
  gloveSkin?: number;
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
  hand(F, sx, { col: glove || skin, skin: glove ? (o.gloveSkin ?? 0) : sk, claw, r });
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
    if (!claw) {
      fingers(F, sx, h, P, col, skin, r);
      return;
    }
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

/** Four fingers curling forward from the bottom of the palm. */
function fingers(F: Prims, sx: number, h: Vec3, P: number, col: Rgb, skin: number, r: number): void {
  for (let i = 0; i < 4; i++) {
    const x = h[0] + sx * (0.022 - i * 0.015) * r;
    const pts: Vec3[] = [
      [x, h[1] - 0.045 * r, h[2] + 0.004],
      [x, h[1] - 0.075 * r, h[2] + 0.012],
      [x, h[1] - 0.09 * r, h[2] + 0.03],
    ];
    F.T(pts, (t) => 0.0105 * r * (1 - 0.25 * t), P, col, skin, { tub: 3, rad: 5, lump: 0 });
  }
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
  /** colour of the boot's turned-down top (boots taller than 5 cm) */
  cuff?: Rgb | null;
  /** aSkin flag of the boot */
  bootSkin?: number;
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
  const { skin, boot = F.C.dark, bootH = 0.12, r = 1, cuff = null, bootSkin = 0 } = o;
  const P = legPart(sx);
  const an = F.J.an(sx);
  if (!boot) {
    F.B([0.046 * r, 0.04, 0.11], [an[0], 0.04, an[2] + 0.045], P, skin, 1, 0.12, [8, 6]);
    return;
  }
  if (bootH > 0.05) bootShaft(F, an, bootH, P, boot, cuff ?? boot, r, bootSkin);
  F.D(bootShape(r), [an[0], 0.05, an[2] + 0.045], P, boot, bootSkin, [12, 8]);
  // sole and heel a shade darker than the boot
  const sole: Rgb = [boot[0] * 0.45, boot[1] * 0.45, boot[2] * 0.45];
  F.fine(() => {
    F.B([0.058 * r, 0.011, 0.128], [an[0], 0.011, an[2] + 0.05], P, sole, 0, 0.02, [10, 5]);
    F.box(0.085 * r, 0.03, 0.06, [an[0], 0.02, an[2] - 0.035], P, sole);
  });
}

/** Boot shaft over the trouser leg (wider than the shin, so it shows), with a turned-down top coloured `fold`. */
function bootShaft(F: Prims, an: Vec3, bootH: number, P: number, boot: Rgb, fold: Rgb, r: number, sk: number): void {
  const top = an[1] + bootH;
  const pts: Vec3[] = [
    [an[0], top, an[2]],
    [an[0], 0.05, an[2] + 0.008],
  ];
  F.T(pts, (t) => r * (0.074 - 0.01 * t), P, boot, sk, { tub: 3, lump: 0.03, cap0: false, cap1: false });
  const ring: Vec3[] = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2;
    return [an[0] + Math.sin(a) * 0.072 * r, top - 0.02, an[2] + Math.cos(a) * 0.072 * r];
  });
  F.fine(() => F.T(ring, 0.018, P, fold, 0, { tub: 12, rad: 5, lump: 0.1, closed: true }));
}

/** Foot of a boot: narrower, lower toe, flat bottom; half extents 0.056 × 0.05 × 0.122 m (× r across). */
const bootShape =
  (r: number) =>
  (v: THREE.Vector3): void => {
    const toe = Math.max(0, v.z);
    const x = v.x * (1 - 0.22 * toe) * 0.056 * r;
    const y = Math.max(v.y, -0.75) * (1 - 0.3 * toe * (v.y > 0 ? 1 : 0)) * 0.05;
    v.set(x, y, v.z * 0.122);
  };
