// Figure armor and coats: breastplate cuirass, sleek pauldrons, pleated hero cape, hip tassets and tailored coat.
import { lerp, smooth, TAU } from '@wc3dev/core';
import { deform, type Rgb, tagBy, twoSided, type Vec3 } from '@wc3dev/procgeo';
import * as THREE from 'three/webgpu';
import type { Prims } from './prims.ts';
import { armPart, PART, SKIN } from './rig.ts';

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

export type PauldronOpts = {
  col: Rgb;
  trim?: Rgb | null;
  skin?: number;
  /** scale factor (e.g. 1.18 for heroic broad shoulders) */
  s?: number;
  /** raised winged ridge along the upper shoulder edge */
  winged?: boolean;
};

/** Sleek curved shoulder pauldron hugging the deltoid on armPart(sx) with overlapping lower lame and contoured rim. */
export function pauldron(F: Prims, sx: number, o: PauldronOpts): void {
  const { col, trim = null, skin = SKIN.metal, s = 1, winged = false } = o;
  const P = armPart(sx);
  const sh = F.J.sh(sx);
  // sleek low-profile medieval dome cupping the shoulder (not a tall sphere)
  const dome = (v: THREE.Vector3): void => {
    const out = sx * v.x > 0 ? 1.12 : 0.75;
    const crown = Math.max(v.y, -0.55);
    const wing = winged ? Math.max(0, v.y) * Math.max(0, sx * v.x) * 0.042 * s : 0;
    const flare = v.y < 0 ? 1 - v.y * 0.22 : 1;
    v.set(v.x * 0.088 * s * out * flare, crown * 0.068 * s + wing, v.z * 0.098 * s * flare);
  };
  F.D(dome, [sh[0] + sx * 0.008 * s, sh[1] + 0.006 * s, sh[2]], P, col, skin, [14, 9]);
  F.fine(() => {
    // contoured lower overlapping lame hugging the upper bicep
    F.B(
      [0.068 * s, 0.028 * s, 0.082 * s],
      [sh[0] + sx * 0.024 * s, sh[1] - 0.046 * s, sh[2]],
      P,
      col,
      skin,
      0.015,
      [10, 6],
    );
    if (!trim) return;
    // curved metallic rim hugging the lower edge of the pauldron
    const rimPts: Vec3[] = Array.from({ length: 7 }, (_, i) => {
      const a = -1.25 + (i / 6) * 2.5;
      return [sh[0] + sx * (0.012 + Math.cos(a) * 0.088) * s, sh[1] - 0.026 * s, sh[2] + Math.sin(a) * 0.095 * s];
    });
    F.T(rimPts, 0.01 * s, P, trim, SKIN.metal, { tub: 8, rad: 4, lump: 0 });
  });
}

export type CapeOpts = {
  col: Rgb;
  trim?: Rgb | null;
  clasp?: Rgb | null;
  /** length down from shoulders, m */
  h?: number;
  /** width half-extent at shoulders / hem */
  w0?: number;
  w1?: number;
  /** backward breeze flare, m */
  sweep?: number;
};

/** Trapezoidal pleated flowing hero cloak with integrated hem trim and shoulder mantle clasps. */
export function cape(F: Prims, o: CapeOpts): void {
  const { col, trim = null, clasp = F.C.brass, h = 1.26, w0 = 0.23, w1 = 0.44, sweep = 0.16 } = o;
  // fitted upper mantle hugging shoulders and collarbone (tucked cleanly inside the back cape)
  F.rag(0.185, 0.245, 0.19, [0, 1.48, 0.005], PART.torso, col, {
    open: 1.55,
    sz: 0.66,
    seg: 14,
    rows: 2,
    flare: 0.02,
  });
  const cols = F.lo ? 6 : 18;
  const rows = F.lo ? 3 : 10;
  const sheet = new THREE.PlaneGeometry(2, 1, cols, rows);
  const hemBand: boolean[] = [];
  const pos = sheet.getAttribute('position');
  for (let i = 0; i < pos.count; i++) hemBand.push(0.5 - pos.getY(i) > 0.88);
  deform(sheet, (v) => {
    const u = v.x; // -1..1 across cape width
    const t = 0.5 - v.y; // 0 at shoulders, 1 at flowing hem
    const pleat = Math.cos(u * Math.PI * 3.5) * 0.022 * (0.15 + 0.85 * t);
    const wrap = (1 - u * u) * 0.04 * (1 - 0.5 * t);
    const x = u * lerp(w0, w1, t ** 0.9);
    const y = 1.46 - t * h - Math.cos(u * Math.PI * 0.5) * 0.045 * t;
    const z = -0.14 - wrap - t * sweep - t * t * 0.04 + pleat;
    v.set(x, y, z);
  });
  // keep cape on SKIN.cloth (0) throughout so vertex interpolation never crosses SKIN.glow (2)
  const goldCloth: Rgb | null = trim ? [trim[0] * 1.15, trim[1] * 1.1, trim[2] * 1.05] : null;
  const g2 = twoSided(sheet, 0.007);
  const halfN = pos.count;
  let vi = 0;
  const paint = (x: number): readonly [number, number, number, number] => {
    const isHem = hemBand[vi++ % halfN];
    if (goldCloth && isHem) return [...goldCloth, SKIN.cloth];
    const shade = 0.84 + 0.16 * Math.min(1, Math.abs(x) / w1);
    return [col[0] * shade, col[1] * shade, col[2] * shade, SKIN.cloth];
  };
  F.parts.push(tagBy(g2, PART.torso, paint));
  if (clasp) {
    F.fine(() => {
      for (const sx of [-1, 1]) {
        F.B([0.022, 0.022, 0.012], [sx * 0.125, 1.42, 0.132], PART.torso, clasp, SKIN.metal, 0, [7, 5]);
      }
    });
  }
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
