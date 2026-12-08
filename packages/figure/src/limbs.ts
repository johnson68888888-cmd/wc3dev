// Figure arms: split upper arm and forearm with rounded elbow joint, bracers, cuffs and sculpted grip hands.
import { lerp, noise3, smooth } from '@wc3dev/core';
import type { Rgb, Vec3 } from '@wc3dev/procgeo';
import type { Paint, Prims } from './prims.ts';
import { armPart, forearmPart, SKIN } from './rig.ts';

export type ArmOpts = {
  /** sleeve colour */
  col: Rgb;
  /** skin colour */
  skin: Rgb;
  /** 'torn' = ragged edge at the elbow */
  sleeve?: 'long' | 'short' | 'none' | 'torn';
  glove?: Rgb | null;
  /** surface flag of the glove (default SKIN.leather) */
  gloveSkin?: number;
  /** zombie fingers */
  claw?: boolean;
  /** curled weapon-grip fingers (living soldiers) */
  grip?: boolean;
  /** thickness scale */
  r?: number;
  cuff?: Rgb | null;
  /** optional forearm bracer / vambrace colour */
  bracer?: Rgb | null;
  bracerSkin?: number;
  /** optional elbow guard colour */
  elbowPad?: Rgb | null;
  padSkin?: number;
  /** aSkin flag of the sleeve (default SKIN.cloth) */
  clothSkin?: number;
  /** aSkin flag of the bare parts */
  skinFlag?: number;
  seed?: number;
};

/** Arm on side sx (+1 left): upper arm (armPart) + rounded-joint forearm and hand (forearmPart). */
export function arm(F: Prims, sx: number, o: ArmOpts): void {
  const { col, skin, sleeve = 'long', glove = null, gloveSkin = SKIN.leather, claw = false, grip = false, r = 1 } = o;
  const clothSkin = o.clothSkin ?? SKIN.cloth;
  const sk = o.skinFlag ?? SKIN.skin;
  const seed = o.seed ?? 0;
  const el = F.J.el(sx);
  const cut = sleeve === 'long' ? -9 : sleeve === 'none' ? 9 : sleeve === 'short' ? el[1] + 0.12 : el[1] + 0.01;
  const jag = sleeve === 'torn' ? 0.04 : 0.008;
  const out: [number, number, number, number] = [0, 0, 0, 0];
  const paint: Paint = (x, y, z) => {
    const cloth = y + jag * noise3(x * 45 + seed, y * 45, z * 45) > cut;
    const c = cloth ? col : skin;
    out[0] = c[0];
    out[1] = c[1];
    out[2] = c[2];
    out[3] = cloth ? clothSkin : sk;
    return out;
  };
  armTubes(F, sx, paint, sleeve === 'none', col, skin, clothSkin, sk, r, seed);
  armTrim(F, sx, o, cut);
  hand(F, sx, { col: glove ?? skin, skin: glove ? gloveSkin : sk, claw, grip, r });
  // a zombie's bare elbow: the bone point pushing through the skin, on the forearm so it turns with the joint
  if (claw && sleeve !== 'long')
    F.fine(() =>
      F.B(
        [0.016 * r, 0.022 * r, 0.014 * r],
        [el[0], el[1] - 0.012, el[2] - 0.05 * r],
        forearmPart(sx),
        F.C.bone,
        0,
        0.2,
        [6, 5],
      ),
    );
}

function armTubes(
  F: Prims,
  sx: number,
  paint: Paint,
  bare: boolean,
  col: Rgb,
  skin: Rgb,
  clothSkin: number,
  sk: number,
  r: number,
  seed: number,
): void {
  const up = armPart(sx);
  const lo = forearmPart(sx);
  const sh = F.J.sh(sx);
  const el = F.J.el(sx);
  const wr = F.J.wr(sx);
  F.B(
    [0.064 * r, 0.058 * r, 0.066 * r],
    [sh[0] * 0.92, sh[1] - 0.015, sh[2]],
    up,
    bare ? skin : col,
    bare ? sk : clothSkin,
    0.05,
    [10, 8],
  );
  F.TC(
    [
      [sh[0] * 0.96, sh[1] + 0.01, sh[2]],
      [el[0], el[1] - 0.022, el[2]],
    ],
    (t) => r * (lerp(0.06, 0.049, t) + 0.005 * Math.sin(Math.PI * t)),
    up,
    paint,
    { tub: F.lo ? 2 : 6, rad: F.lo ? 5 : 9, seed, e: 0.06, cap0: true, cap1: true },
  );
  F.TC(
    [
      [el[0], el[1] + 0.022, el[2]],
      [wr[0], wr[1] - 0.025, wr[2]],
    ],
    (t) => r * (0.049 + 0.004 * Math.sin(Math.PI * Math.min(1, t / 0.55)) - 0.014 * smooth(0.45, 1, t)),
    lo,
    paint,
    { tub: F.lo ? 2 : 6, rad: F.lo ? 5 : 9, seed: seed + 1, e: 0.06, cap0: true, cap1: false },
  );
  // smooth joint bridge centred on the elbow pivot (eliminates puppet pinch at close range)
  F.fine(() => F.B([0.048 * r, 0.048 * r, 0.048 * r], el, up, bare ? skin : col, bare ? sk : clothSkin, 0.03, [8, 6]));
}

/** Ragged sleeve edge, elbow pad, forearm bracer and wrist cuff. */
function armTrim(F: Prims, sx: number, o: ArmOpts, cut: number): void {
  const { col, sleeve = 'long', r = 1, cuff = null, bracer = null, elbowPad = null, seed = 0 } = o;
  const lo = forearmPart(sx);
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
      F.rag(0.06 * r, 0.064 * r, sleeve === 'torn' ? 0.07 : 0.05, [el[0] * 0.99, cut + 0.04, el[2]], lo, col, rag),
    );
  }
  if (elbowPad) {
    const pSkin = o.padSkin ?? SKIN.metal;
    F.fine(() =>
      F.B([0.042 * r, 0.04 * r, 0.026 * r], [el[0], el[1], el[2] - 0.036], lo, elbowPad, pSkin, 0.02, [8, 6]),
    );
  }
  if (bracer) {
    const bSkin = o.bracerSkin ?? SKIN.leather;
    const mid: Vec3 = [lerp(el[0], wr[0], 0.32), lerp(el[1], wr[1], 0.32), lerp(el[2], wr[2], 0.32)];
    F.fine(() =>
      F.T([mid, [wr[0], wr[1] + 0.01, wr[2]]], (t) => r * lerp(0.054, 0.044, t), lo, bracer, bSkin, {
        tub: 3,
        rad: 8,
        lump: 0.02,
      }),
    );
  }
  if (cuff) {
    const cSkin = o.padSkin ?? SKIN.metal;
    F.fine(() =>
      F.T(
        [
          [wr[0], wr[1] + 0.065, wr[2]],
          [wr[0], wr[1] + 0.008, wr[2]],
        ],
        (t) => r * lerp(0.053, 0.047, t),
        lo,
        cuff,
        cSkin,
        { tub: 2, rad: 8, cap0: false, cap1: false, lump: 0.02 },
      ),
    );
  }
}

export type HandOpts = { col: Rgb; skin?: number; claw?: boolean; grip?: boolean; r?: number };

export function hand(F: Prims, sx: number, o: HandOpts): void {
  const { col, skin = SKIN.skin, claw = false, grip = false, r = 1 } = o;
  const P = forearmPart(sx);
  const h = F.J.hand(sx);
  F.B([0.036 * r, 0.056 * r, 0.026 * r], h, P, col, skin, 0.06, [9, 7]);
  F.fine(() => {
    const tz = grip ? 0.028 : 0.03;
    const tx = h[0] - sx * (grip ? 0.022 : 0.01);
    F.B([0.015 * r, 0.034 * r, 0.015 * r], [tx, h[1] + 0.008, h[2] + tz], P, col, skin, 0.04, [5, 4]);
    if (claw) {
      claws(F, h, P, col, skin);
      return;
    }
    fingers(F, sx, h, P, col, skin, r, grip);
  });
}

const NAIL: Rgb = [0.2, 0.18, 0.13];

/** Zombie hand: four long bony fingers hooked forward, swollen knuckles and cracked dark nails. */
function claws(F: Prims, h: Vec3, P: number, col: Rgb, skin: number): void {
  for (let i = 0; i < 4; i++) {
    const x = h[0] + (i - 1.5) * 0.0145;
    const len = 1 - Math.abs(i - 1.3) * 0.12;
    const tip: Vec3 = [x * 1.0 + (i - 1.5) * 0.004, h[1] - 0.118 * len, h[2] + 0.036];
    const pts: Vec3[] = [
      [x, h[1] - 0.036, h[2] + 0.002],
      [x + (i - 1.5) * 0.002, h[1] - 0.082 * len, h[2] + 0.012],
      tip,
    ];
    F.T(pts, (t) => 0.0098 * (1 - 0.35 * t), P, col, skin, { tub: 4, rad: 5, lump: 0.05 });
    F.B([0.0105, 0.009, 0.0105], pts[1], P, col, skin, 0.1, [5, 4]);
    F.T([tip, [tip[0], tip[1] - 0.022, tip[2] + 0.02]], (t) => 0.0062 * (1 - 0.8 * t), P, NAIL, 0, {
      tub: 2,
      rad: 4,
      lump: 0,
    });
  }
}

/** Four fingers: curled into a grip wrap when `grip`, or gently relaxed downward. */
function fingers(F: Prims, sx: number, h: Vec3, P: number, col: Rgb, skin: number, r: number, grip: boolean): void {
  for (let i = 0; i < 4; i++) {
    const x = h[0] + sx * (0.021 - i * 0.014) * r;
    const pts: Vec3[] = grip
      ? [
          [x, h[1] - 0.036 * r, h[2] + 0.006],
          [x - sx * 0.012 * r, h[1] - 0.052 * r, h[2] + 0.026],
          [x - sx * 0.028 * r, h[1] - 0.038 * r, h[2] + 0.018],
        ]
      : [
          [x, h[1] - 0.042 * r, h[2] + 0.004],
          [x, h[1] - 0.068 * r, h[2] + 0.016],
          [x - sx * 0.008 * r, h[1] - 0.08 * r, h[2] + 0.032],
        ];
    F.T(pts, (t) => 0.0102 * r * (1 - 0.22 * t), P, col, skin, { tub: 3, rad: 5, lump: 0 });
  }
}
