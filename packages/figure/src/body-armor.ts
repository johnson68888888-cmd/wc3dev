// Figure body armour and coats: breastplate cuirass, hip tassets and a tailored split coat.
import { smooth, TAU } from '@wc3dev/core';
import type { Rgb, Vec3 } from '@wc3dev/procgeo';
import type * as THREE from 'three/webgpu';
import type { Prims } from './prims.ts';
import { PART, SKIN } from './rig.ts';

export type CuirassOpts = {
  col: Rgb;
  trim?: Rgb | null;
  skin?: number;
  /** glowing or metallic chest crest emblem */
  emblem?: Rgb | null;
  emblemGlow?: boolean;
  w?: number;
  h?: number;
  d?: number;
};

/** Sculpted breastplate and backplate over the torso with center keel ridge, gorget rim and optional chest crest. */
export function cuirass(F: Prims, o: CuirassOpts): void {
  const { col, trim = null, skin = SKIN.metal, emblem = null, emblemGlow = false, w = 0.218, h = 0.265, d = 0.145 } = o;
  const plate = (v: THREE.Vector3): void => {
    const yy = v.y;
    const sh = smooth(-0.4, 0.55, yy);
    const X = v.x * w * (0.72 + 0.4 * sh - 0.22 * smooth(0.75, 1, yy));
    const keel = v.z > 0 ? 0.16 * Math.max(0, 1 - Math.abs(v.x) * 2.2) * Math.exp(-((yy - 0.2) ** 2) * 3) : 0;
    const Z = v.z * d * (0.84 + 0.2 * sh) + keel * d;
    v.set(X, yy * h, Z);
  };
  F.D(plate, [0, 1.24, 0.006], PART.torso, col, skin, [18, 13]);
  if (trim) cuirassTrim(F, trim, w, d);
  if (emblem) {
    const es = emblemGlow ? SKIN.glow : SKIN.metal;
    F.fine(() => {
      F.box(0.044, 0.06, 0.015, [0, 1.32, d + 0.02], PART.torso, emblem, [0, 0, Math.PI / 4], es);
      F.box(0.095, 0.015, 0.014, [0, 1.32, d + 0.016], PART.torso, trim ?? emblem, [0, 0, 0], SKIN.metal);
      F.box(0.015, 0.11, 0.014, [0, 1.32, d + 0.016], PART.torso, trim ?? emblem, [0, 0, 0], SKIN.metal);
    });
  }
}

function cuirassTrim(F: Prims, trim: Rgb, w: number, d: number): void {
  F.fine(() => {
    const gorget: Vec3[] = Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * TAU;
      return [Math.sin(a) * 0.115, 1.465 - 0.025 * Math.cos(a), Math.cos(a) * 0.095 + 0.015];
    });
    F.T(gorget, 0.017, PART.torso, trim, SKIN.metal, { tub: 12, rad: 5, lump: 0, closed: true });
    const waist: Vec3[] = Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * TAU;
      return [Math.sin(a) * w * 0.78, 1.03, Math.cos(a) * d * 0.88];
    });
    F.T(waist, 0.013, PART.torso, trim, SKIN.metal, { tub: 12, rad: 4, lump: 0, closed: true });
  });
}

export type TassetsOpts = { col: Rgb; trim?: Rgb | null; skin?: number; y?: number; h?: number };

/** Segmented armored hip plates (fauld / tassets) flanking the belt over the upper thighs. */
export function tassets(F: Prims, o: TassetsOpts): void {
  const { col, trim = null, skin = SKIN.metal, y = 0.94, h = 0.22 } = o;
  for (const sx of [-1, 1]) {
    F.box(0.038, h, 0.15, [sx * 0.185, y - h * 0.42, 0.015], PART.torso, col, [0, 0, sx * 0.16], skin);
    F.fine(() => {
      F.box(0.092, h * 0.85, 0.024, [sx * 0.106, y - h * 0.38, 0.14], PART.torso, col, [-0.14, sx * 0.28, 0], skin);
      if (trim) {
        F.box(0.044, 0.02, 0.155, [sx * 0.195, y - h * 0.84, 0.015], PART.torso, trim, [0, 0, sx * 0.16], SKIN.metal);
      }
    });
  }
}

export type CoatOpts = {
  col: Rgb;
  trim?: Rgb | null;
  y0?: number;
  h?: number;
  r0?: number;
  r1?: number;
  open?: number;
  seed?: number;
};

/** Tailored split coat / surcoat skirt with waist taper, flared hem and optional front trim lapels. */
export function coat(F: Prims, o: CoatOpts): void {
  const { col, trim = null, y0 = 1.03, h = 0.46, r0 = 0.17, r1 = 0.26, open = 0.78, seed = 3 } = o;
  F.rag(r0, r1, h, [0, y0, 0], PART.torso, col, { open, sz: 0.8, flare: 0.04, jag: 0.015, seg: 16, rows: 4, seed });
  if (trim) {
    const half = open * 0.5;
    F.fine(() => {
      for (const sx of [-1, 1]) {
        const a = sx * half;
        const pts: Vec3[] = [
          [Math.sin(a) * r0, y0, Math.cos(a) * r0 * 0.8],
          [Math.sin(a) * (r1 + 0.03), y0 - h, Math.cos(a) * (r1 + 0.03) * 0.8],
        ];
        F.T(pts, 0.011, PART.torso, trim, SKIN.leather, { tub: 3, rad: 4, lump: 0 });
      }
    });
  }
}
