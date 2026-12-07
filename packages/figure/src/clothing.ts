// Figure clothing: skirts and coat tails, belts, straps, pouches, collars, scarves, hats, wounds.
import { TAU } from '@wc3dev/core';
import type { Rgb, Vec3 } from '@wc3dev/procgeo';
import * as THREE from 'three/webgpu';
import type { Prims } from './prims.ts';

/** 8 points of a loop around the body (a `closed` tube); at(a) maps the angle to a point. */
const ring = (at: (a: number) => Vec3): Vec3[] => Array.from({ length: 8 }, (_, i) => at((i / 8) * TAU));
const BAND = { rad: 4, lump: 0, closed: true } as const;

export type SkirtOpts = {
  col: Rgb;
  y0?: number;
  h?: number;
  r0?: number;
  r1?: number;
  jag?: number;
  /** front gap angle for open coats */
  open?: number;
  sz?: number;
  seed?: number;
  flare?: number;
  folds?: number;
  foldAmp?: number;
  part?: number;
};

/** Hanging skirt / coat tails / ragged shirt hem from y0 down by h. */
export function skirt(F: Prims, o: SkirtOpts): void {
  const { col, y0 = 1.0, h = 0.25, r0 = 0.19, r1 = 0.22, jag = 0, open = 0, sz = 0.72, seed = 0, flare = 0 } = o;
  F.rag(r0, r1, h, [0, y0, 0], o.part ?? 0, col, { jag, open, sz, seed, flare, folds: o.folds, foldAmp: o.foldAmp });
}

export type BeltOpts = { col?: Rgb; y?: number; buckle?: Rgb | null; w?: number; d?: number };

export function belt(F: Prims, o: BeltOpts): void {
  const { col = F.C.leather, y = 0.99, buckle = F.C.brass, w = 0.19, d = 0.135 } = o;
  F.T(
    ring((a) => [Math.sin(a) * w, y, Math.cos(a) * d]),
    0.026,
    0,
    col,
    0,
    { tub: 16, ...BAND },
  );
  if (buckle) F.fine(() => F.box(0.05, 0.045, 0.02, [0, y, d + 0.012], 0, buckle));
}

/** Diagonal strap across the chest from the left shoulder to the right hip (sx = -1 mirrors it). */
export function strap(F: Prims, o: { col?: Rgb; sx?: number; w?: number }): void {
  const { col = F.C.leather, sx = 1, w = 0.03 } = o;
  const pts: Vec3[] = [
    [sx * 0.15, 1.46, 0.07],
    [sx * 0.02, 1.3, 0.155],
    [-sx * 0.12, 1.08, 0.15],
    [-sx * 0.19, 0.98, 0.02],
    [-sx * 0.05, 1.04, -0.13],
    [sx * 0.1, 1.3, -0.135],
    [sx * 0.15, 1.46, 0.07],
  ];
  F.T(pts, w * 0.5, 0, col, 0, { tub: 18, rad: 4, lump: 0, sz: 0.5 });
}

export function pouch(F: Prims, o: { p: Vec3; col?: Rgb; s?: number }): void {
  const { p, col = F.C.leather, s = 1 } = o;
  F.box(0.08 * s, 0.09 * s, 0.05 * s, p, 0, col);
}

export function collar(F: Prims, o: { col: Rgb; y?: number; r?: number }): void {
  const { col, y = 1.45, r = 0.1 } = o;
  const pts = ring((a) => [Math.sin(a) * r, y + 0.015 * Math.cos(a), Math.cos(a) * r * 0.85 + 0.02]);
  F.T(pts, 0.035, 0, col, 0, { tub: 12, rad: 5, lump: 0.15, closed: true });
}

/** Collar ring plus a tail hanging at the back. */
export function scarf(F: Prims, o: { col: Rgb; y?: number }): void {
  const { col, y = 1.46 } = o;
  collar(F, { col, y, r: 0.095 });
  const tail: Vec3[] = [
    [0.03, y - 0.02, -0.1],
    [0.05, y - 0.15, -0.14],
    [0.03, y - 0.3, -0.15],
  ];
  F.fine(() => F.T(tail, 0.035, 0, col, 0, { tub: 4, rad: 5, sx: 1, sz: 0.4 }));
}

export type HatType = 'kettle' | 'brim' | 'hood' | 'cap';
export type HatOpts = { col: Rgb; col2?: Rgb; p?: Vec3 };

/** 'kettle' steel brimmed helmet, 'brim' wide-brim hat, 'hood', 'cap'. */
export function hat(F: Prims, type: HatType, o: HatOpts): void {
  const { col, col2 = col, p = [0, 1.63, 0.04] } = o;
  const [x, y, z] = p;
  const cylinder = (r0: number, r1: number, h: number, seg: number, q: Vec3, tilt: number, c: Rgb): void => {
    F.put(new THREE.CylinderGeometry(r0, r1, h, seg), q, 1, c, [tilt, 0, 0]);
  };
  if (type === 'kettle') {
    F.B([0.115, 0.085, 0.12], [x, y + 0.055, z - 0.005], 1, col, 0, 0.02, [14, 8]);
    cylinder(0.15, 0.165, 0.022, F.lo ? 8 : 18, [x, y + 0.035, z], -0.08, col);
    const rim = ring((a) => [x + Math.sin(a) * 0.118, y + 0.04, z + Math.cos(a) * 0.123]);
    F.fine(() => F.T(rim, 0.012, 1, col2, 0, { tub: 12, ...BAND }));
  } else if (type === 'brim') {
    cylinder(0.075, 0.1, 0.12, F.lo ? 7 : 12, [x, y + 0.11, z - 0.01], -0.12, col);
    cylinder(0.19, 0.2, 0.02, F.lo ? 8 : 18, [x, y + 0.055, z], -0.12, col);
    F.fine(() => cylinder(0.102, 0.104, 0.025, 12, [x, y + 0.075, z - 0.008], -0.12, col2));
  } else if (type === 'hood') {
    const hood = (v: THREE.Vector3): void => {
      let Z = v.z;
      if (Z > 0.55) Z = 0.55 + (Z - 0.55) * 0.2;
      v.set(v.x * 0.125, v.y * 0.135, Z * 0.13);
    };
    F.D(hood, [x, y + 0.02, z - 0.02], 1, col, 0, [14, 10]);
    F.rag(0.14, 0.21, 0.13, [x, y - 0.07, z - 0.04], 0, col, { open: 1.6, sz: 0.8, seg: 12, rows: 2 });
  } else {
    F.B([0.108, 0.06, 0.11], [x, y + 0.055, z - 0.01], 1, col, 0, 0.05, [12, 8]);
    F.box(0.12, 0.012, 0.08, [x, y + 0.045, z + 0.11], 1, col2, [-0.15, 0, 0]);
  }
}

export function wound(F: Prims, o: { p: Vec3; s?: number; part?: number }): void {
  const { p, s = 1, part = 0 } = o;
  F.B([0.045 * s, 0.055 * s, 0.025 * s], p, part, F.C.blood, 0, 0.3, [8, 6]);
}
