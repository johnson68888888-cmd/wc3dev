// Figure body: torso, hips, neck, head (with zombie face) and hair.
import { fbm3, rng, smooth, TAU } from '@wc3dev/core';
import type { Rgb, Vec3 } from '@wc3dev/procgeo';
import type * as THREE from 'three/webgpu';
import type { Prims } from './prims.ts';

export type TorsoOpts = {
  col: Rgb;
  skin?: number;
  y?: number;
  /** half extents */
  w?: number;
  h?: number;
  d?: number;
  /** tips the top forward */
  hunch?: number;
  /** pushes the lower front out */
  belly?: number;
  chest?: number;
  lump?: number;
};

/** Torso from the waist (~0.95) to the shoulders (~1.5). */
export function torso(F: Prims, o: TorsoOpts): void {
  const { col, skin = 0, y = 1.22, w = 0.2, h = 0.28, d = 0.13, hunch = 0, belly = 0, chest = 0.12, lump = 0.05 } = o;
  const shape = (v: THREE.Vector3): void => {
    const yy = v.y;
    let X = v.x;
    let Y = v.y;
    let Z = v.z;
    const sh = smooth(-0.3, 0.6, yy);
    X *= 0.74 + 0.34 * sh - 0.22 * smooth(0.7, 1, yy);
    Z *= 0.86 + 0.14 * sh;
    if (Z > 0) Z += chest * Math.exp(-((yy - 0.35) ** 2) * 8) * Z + belly * Math.exp(-((yy + 0.45) ** 2) * 4) * Z;
    if (Z < 0) Z -= 0.12 * Math.exp(-((yy - 0.4) ** 2) * 6) * Z;
    const s = 1 + lump * fbm3(v.x * 3 + 1, v.y * 3, v.z * 3, 2);
    X *= w * s;
    Y *= h * s;
    Z *= d * s;
    Z += hunch * Math.max(0, yy) ** 1.5 * 0.18;
    Y -= hunch * Math.max(0, yy) ** 2 * 0.05;
    v.set(X, Y, Z);
  };
  F.D(shape, [0, y, 0], 0, col, skin, [18, 14]);
}

export function hips(F: Prims, o: { col: Rgb; y?: number; w?: number; h?: number; d?: number }): void {
  const { col, y = 0.95, w = 0.18, h = 0.12, d = 0.125 } = o;
  F.B([w, h, d], [0, y, 0], 0, col, 0, 0.08, [12, 8]);
}

export function neck(F: Prims, o: { col: Rgb; skin?: number; r?: number; top?: Vec3 }): void {
  const { col, skin = 1, r = 0.055, top = [0, 1.57, 0.03] } = o;
  F.T([[0, 1.42, 0], top], r, 0, col, skin, { tub: 3 });
}

export type HeadOpts = {
  col: Rgb;
  /** centre */
  p?: Vec3;
  s?: number;
  /** sunken sockets, glowing eyes, hanging jaw */
  zombie?: boolean;
  nose?: boolean;
  ears?: boolean;
  /** how far the zombie jaw hangs */
  jaw?: number;
  /** false: no painted eyes on a living head */
  eyes?: boolean | null;
  /** eyebrow colour of a living head */
  brow?: Rgb;
};

export function head(F: Prims, o: HeadOpts): void {
  const { col, p = [0, 1.63, 0.04], s = 1.08, zombie = false, nose = true, ears = true } = o;
  const r = 0.1 * s;
  F.D(
    (v) => {
      let X = v.x * 0.92;
      const Y = v.y * 1.12;
      let Z = v.z;
      const low = smooth(-0.15, -0.95, v.y);
      X *= 1 - 0.3 * low;
      if (Z > 0) Z *= 1 - 0.1 * low;
      if (Z < 0) Z *= 1.08;
      if (zombie) X *= 1 - 0.12 * Math.exp(-((v.y + 0.2) ** 2) * 10) * smooth(0.2, 0.8, v.z);
      Z += 0.12 * Math.exp(-((v.y - 0.3) ** 2) * 20) * smooth(0.4, 0.9, v.z);
      const k = 1 + 0.04 * fbm3(v.x * 3, v.y * 3 + 9, v.z * 3, 2);
      v.set(X * r * k, Y * r * k, Z * r * 1.02 * k);
    },
    p,
    1,
    col,
    1,
    [14, 11],
  );
  const f = (x: number, y: number, z: number): Vec3 => [p[0] + x * s, p[1] + y * s, p[2] + z * s];
  if (nose) F.fine(() => F.B([0.015 * s, 0.024 * s, 0.018 * s], f(0, -0.008, 0.099), 1, col, 1, 0.05, [6, 5]));
  if (ears)
    F.fine(() => {
      for (const sx of [-1, 1])
        F.B([0.015 * s, 0.035 * s, 0.025 * s], f(sx * 0.09, 0.0, -0.005), 1, col, 1, 0.1, [6, 5]);
    });
  if (zombie) zombieFace(F, col, s, o.jaw ?? 0, f);
  else if (o.eyes !== false) F.fine(() => livingFace(F, col, o.brow ?? HAIR_DARK, f));
}

const HAIR_DARK: Rgb = [0.07, 0.045, 0.03];
const EYE_WHITE: Rgb = [0.5, 0.47, 0.42];

/** Eye whites and pupils, brows and the mouth of a living head. */
function livingFace(F: Prims, col: Rgb, brow: Rgb, f: (x: number, y: number, z: number) => Vec3): void {
  const lips: Rgb = [col[0] * 0.72, col[1] * 0.45, col[2] * 0.42];
  for (const sx of [-1, 1]) {
    F.B([0.015, 0.009, 0.006], f(sx * 0.036, 0.018, 0.09), 1, EYE_WHITE, 0, 0, [6, 4]);
    F.B([0.006, 0.007, 0.004], f(sx * 0.035, 0.018, 0.096), 1, F.C.dark, 0, 0, [5, 4]);
    F.B([0.019, 0.0055, 0.008], f(sx * 0.037, 0.038, 0.096), 1, brow, 0, 0.1, [6, 4]);
  }
  F.B([0.02, 0.004, 0.006], f(0, -0.046, 0.092), 1, lips, 0, 0.05, [6, 4]);
}

function zombieFace(F: Prims, col: Rgb, s: number, jaw: number, f: (x: number, y: number, z: number) => Vec3): void {
  const C = F.C;
  for (const sx of [-1, 1]) {
    F.B([0.03 * s, 0.024 * s, 0.02 * s], f(sx * 0.038, 0.028, 0.088), 1, C.dark, 0, 0.1, [7, 5]);
    F.B([0.012 * s, 0.012 * s, 0.012 * s], f(sx * 0.038, 0.028, 0.098), 1, C.white, 2, 0, [6, 5]);
  }
  F.B([0.045 * s, 0.03 * s + jaw * 0.3, 0.03 * s], f(0, -0.065 - jaw * 0.3, 0.075), 1, C.dark, 0, 0.15, [8, 6]);
  F.B([0.055 * s, 0.025 * s, 0.055 * s], f(0, -0.1 - jaw, 0.045), 1, col, 1, 0.12, [8, 6]);
  F.fine(() => {
    const ridge: Rgb = [col[0] * 0.8, col[1] * 0.8, col[2] * 0.8];
    for (let i = -2; i <= 2; i++)
      F.B([0.007 * s, 0.012 * s, 0.006 * s], f(i * 0.014, -0.05, 0.1), 1, C.bone, 0, 0, [4, 3]);
    for (let i = -1.5; i <= 1.5; i++)
      F.B([0.006 * s, 0.01 * s, 0.005 * s], f(i * 0.013, -0.082 - jaw, 0.095), 1, C.bone, 0, 0.2, [4, 3]);
    for (const sx of [-1, 1]) {
      F.B([0.032 * s, 0.011 * s, 0.016 * s], f(sx * 0.04, 0.052, 0.094), 1, ridge, 1, 0.2, [6, 4]);
      F.B([0.006 * s, 0.009 * s, 0.004 * s], f(sx * 0.008, -0.018, 0.112), 1, C.dark, 0, 0, [4, 3]);
    }
  });
}

export type HairOpts = { col: Rgb; p?: Vec3; style?: 'short' | 'long' | 'tufts'; seed?: number };

/** Hair: 'tufts' (patchy, zombies), 'short', 'long'. */
export function hair(F: Prims, o: HairOpts): void {
  const { col, p = [0, 1.63, 0.04], style = 'short', seed = 0 } = o;
  if (style === 'tufts') {
    const R = rng(seed + 3);
    for (let i = 0; i < (F.lo ? 2 : 5); i++) {
      const a = R() * TAU;
      const e = 0.3 + R() * 0.9;
      const q: Vec3 = [
        p[0] + Math.sin(a) * Math.cos(e) * 0.085,
        p[1] + Math.sin(e) * 0.1,
        p[2] - 0.01 + Math.cos(a) * Math.cos(e) * 0.085 - 0.02,
      ];
      F.B([0.045, 0.03, 0.045], q, 1, col, 0, 0.5, [7, 5]);
    }
    return;
  }
  F.B([0.106, 0.075, 0.108], [p[0], p[1] + 0.05, p[2] - 0.015], 1, col, 0, style === 'long' ? 0.25 : 0.15, [12, 8]);
  if (style === 'long') F.B([0.1, 0.12, 0.05], [p[0], p[1] - 0.04, p[2] - 0.08], 1, col, 0, 0.3, [10, 8]);
}
