// Figure clothing: skirts, belts, straps, pouches, collars, layered scarves, sculpted hats / hoods and wounds.
import { TAU } from '@wc3dev/core';
import { deform, type Rgb, tagBy, twoSided, type Vec3 } from '@wc3dev/procgeo';
import * as THREE from 'three/webgpu';
import type { Prims } from './prims.ts';
import { PART, SKIN } from './rig.ts';

/** 8 points of a loop around the body (a `closed` tube); at(a) maps the angle to a point. */
const ring = (at: (a: number) => Vec3): Vec3[] => Array.from({ length: 8 }, (_, i) => at((i / 8) * TAU));
const BAND = { rad: 5, lump: 0, closed: true } as const;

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
  const { col, y0 = 1.0, h = 0.25, r0 = 0.185, r1 = 0.22, jag = 0, open = 0, sz = 0.74, seed = 0, flare = 0 } = o;
  F.rag(r0, r1, h, [0, y0, 0], o.part ?? PART.torso, col, {
    jag,
    open,
    sz,
    seed,
    flare,
    folds: o.folds,
    foldAmp: o.foldAmp,
  });
}

export type BeltOpts = { col?: Rgb; y?: number; buckle?: Rgb | null; w?: number; d?: number; skin?: number };

export function belt(F: Prims, o: BeltOpts): void {
  const { col = F.C.leather, y = 1.0, buckle = F.C.brass, w = 0.175, d = 0.128, skin = SKIN.leather } = o;
  F.T(
    ring((a) => [Math.sin(a) * w, y, Math.cos(a) * d]),
    0.025,
    PART.torso,
    col,
    skin,
    { tub: 16, ...BAND },
  );
  if (buckle) {
    F.fine(() => {
      F.box(0.056, 0.05, 0.018, [0, y, d + 0.012], PART.torso, buckle, [0, 0, 0], SKIN.metal);
      F.box(0.026, 0.026, 0.022, [0, y, d + 0.014], PART.torso, col, [0, 0, 0], skin);
    });
  }
}

/** Diagonal baldric strap across the chest (sx = -1 mirrors it), with optional brass ammo loops. */
export function strap(F: Prims, o: { col?: Rgb; sx?: number; w?: number; ammo?: Rgb | null }): void {
  const { col = F.C.leather, sx = 1, w = 0.032, ammo = null } = o;
  const pts: Vec3[] = [
    [sx * 0.155, 1.46, 0.075],
    [sx * 0.03, 1.3, 0.16],
    [-sx * 0.1, 1.09, 0.148],
    [-sx * 0.178, 1.0, 0.02],
    [-sx * 0.05, 1.05, -0.135],
    [sx * 0.1, 1.31, -0.14],
    [sx * 0.155, 1.46, 0.075],
  ];
  F.T(pts, w * 0.5, PART.torso, col, SKIN.leather, { tub: 18, rad: 4, lump: 0, sz: 0.45 });
  if (ammo) {
    F.fine(() => {
      for (let i = 0; i < 4; i++) {
        const t = i / 3;
        const px = sx * (0.11 - 0.18 * t);
        const py = 1.39 - 0.24 * t;
        F.box(0.013, 0.036, 0.016, [px, py, 0.165 - 0.01 * t], PART.torso, ammo, [0, 0, -sx * 0.55], SKIN.metal);
      }
    });
  }
}

export function pouch(F: Prims, o: { p: Vec3; col?: Rgb; s?: number; stud?: Rgb | null }): void {
  const { p, col = F.C.leather, s = 1, stud = F.C.brass } = o;
  F.B([0.042 * s, 0.048 * s, 0.028 * s], p, PART.torso, col, SKIN.leather, 0.05, [8, 6]);
  F.fine(() => {
    F.box(
      0.078 * s,
      0.028 * s,
      0.052 * s,
      [p[0], p[1] + 0.026 * s, p[2] + 0.004],
      PART.torso,
      col,
      [0.15, 0, 0],
      SKIN.leather,
    );
    if (stud)
      F.B(
        [0.008 * s, 0.008 * s, 0.006 * s],
        [p[0], p[1] + 0.016 * s, p[2] + 0.032 * s],
        PART.torso,
        stud,
        SKIN.metal,
        0,
        [5, 4],
      );
  });
}

export function collar(F: Prims, o: { col: Rgb; y?: number; r?: number }): void {
  const { col, y = 1.46, r = 0.105 } = o;
  const pts = ring((a) => [Math.sin(a) * r, y + 0.018 * Math.cos(a), Math.cos(a) * r * 0.85 + 0.015]);
  F.T(pts, 0.034, PART.torso, col, SKIN.cloth, { tub: 12, rad: 6, lump: 0.12, closed: true });
}

/** Layered faction neck scarf with draped front wrap and trailing back tail. */
export function scarf(F: Prims, o: { col: Rgb; y?: number }): void {
  const { col, y = 1.465 } = o;
  collar(F, { col, y, r: 0.098 });
  F.fine(() => {
    const front: Vec3[] = [
      [-0.04, y - 0.01, 0.115],
      [-0.06, y - 0.12, 0.155],
      [-0.05, y - 0.22, 0.152],
    ];
    const back: Vec3[] = [
      [0.04, y - 0.01, -0.105],
      [0.07, y - 0.16, -0.155],
      [0.04, y - 0.34, -0.185],
    ];
    F.T(front, (t) => 0.034 * (1 - 0.2 * t), PART.torso, col, SKIN.cloth, { tub: 4, rad: 5, sx: 1.1, sz: 0.35 });
    F.T(back, (t) => 0.038 * (1 - 0.15 * t), PART.torso, col, SKIN.cloth, { tub: 5, rad: 5, sx: 1.15, sz: 0.35 });
  });
}

export type HatType = 'kettle' | 'brim' | 'hood' | 'cap';
export type HatOpts = { col: Rgb; col2?: Rgb; p?: Vec3 };

/** 'kettle' crested steel helmet, 'brim' slouch wide-brim hat, 'hood' open-front pointed cowl, 'cap'. */
export function hat(F: Prims, type: HatType, o: HatOpts): void {
  const { col, col2 = col, p = [0, 1.63, 0.025] } = o;
  if (type === 'kettle') kettleHat(F, p, col, col2);
  else if (type === 'brim') brimHat(F, p, col, col2);
  else if (type === 'hood') hoodHat(F, p, col, col2);
  else {
    F.B([0.106, 0.06, 0.11], [p[0], p[1] + 0.055, p[2] - 0.01], PART.head, col, SKIN.cloth, 0.05, [12, 8]);
    F.box(0.12, 0.012, 0.08, [p[0], p[1] + 0.045, p[2] + 0.108], PART.head, col2, [-0.15, 0, 0]);
  }
}

function kettleHat(F: Prims, p: Vec3, col: Rgb, col2: Rgb): void {
  const [x, y, z] = p;
  F.B([0.112, 0.086, 0.118], [x, y + 0.058, z - 0.005], PART.head, col, SKIN.metal, 0.015, [14, 9]);
  // sloped riveted brim
  const brim = new THREE.CylinderGeometry(0.115, 0.178, 0.042, F.lo ? 8 : 20, 1, true);
  F.put(brim, [x, y + 0.026, z], PART.head, col, [-0.06, 0, 0], SKIN.metal);
  F.put(
    new THREE.CylinderGeometry(0.165, 0.178, 0.012, F.lo ? 8 : 20),
    [x, y + 0.01, z],
    PART.head,
    col,
    [-0.06, 0, 0],
    SKIN.metal,
  );
  F.fine(() => {
    const rim = ring((a) => [x + Math.sin(a) * 0.115, y + 0.042, z + Math.cos(a) * 0.12]);
    F.T(rim, 0.011, PART.head, col2, SKIN.metal, { tub: 14, ...BAND });
    // central crown comb ridge
    F.box(0.014, 0.032, 0.16, [x, y + 0.14, z - 0.005], PART.head, col2, [-0.06, 0, 0], SKIN.metal);
  });
}

function brimHat(F: Prims, p: Vec3, col: Rgb, col2: Rgb): void {
  const [x, y, z] = p;
  // pinched crown
  const crown = (v: THREE.Vector3): void => {
    const pinch = 1 - 0.25 * Math.max(0, v.y) * Math.max(0, v.z);
    v.set(v.x * 0.102 * pinch, Math.max(v.y, -0.5) * 0.115, v.z * 0.112);
  };
  F.D(crown, [x, y + 0.095, z - 0.01], PART.head, col, SKIN.leather, [14, 9], [-0.08, 0, 0]);
  // dramatic curved wide brim (dipped at front & back, swooping slightly up at the sides)
  const brim = (v: THREE.Vector3): void => {
    const r = Math.hypot(v.x, v.z);
    const curl = Math.abs(v.x) * 0.028 - Math.abs(v.z) * 0.024;
    v.set(v.x * 0.215, v.y * 0.012 + curl * r, v.z * 0.22);
  };
  F.D(brim, [x, y + 0.048, z - 0.005], PART.head, col, SKIN.leather, [18, 5], [-0.08, 0, 0]);
  F.fine(() => {
    const band = ring((a) => [x + Math.sin(a) * 0.104, y + 0.064, z - 0.008 + Math.cos(a) * 0.112]);
    F.T(band, 0.014, PART.head, col2, SKIN.cloth, { tub: 14, ...BAND });
    F.box(0.016, 0.022, 0.024, [x + 0.105, y + 0.068, z + 0.02], PART.head, F.C.brass, [0, 0, 0], SKIN.metal);
  });
}

function hoodHat(F: Prims, p: Vec3, col: Rgb, col2: Rgb): void {
  const [x, y, z] = p;
  // deep watchman cowl overhanging the brow, framing the shadowed face, sweeping to a pointed peak behind
  const cols = F.lo ? 8 : 16;
  const rows = F.lo ? 4 : 10;
  const cowl = new THREE.PlaneGeometry(2, 1, cols, rows);
  const pos = cowl.getAttribute('position');
  const rimFlag: boolean[] = [];
  for (let i = 0; i < pos.count; i++) rimFlag.push(0.5 - pos.getY(i) < 0.12);
  deform(cowl, (v) => {
    const u = v.x; // -1 right jaw .. 0 crown brow .. +1 left jaw
    const t = 0.5 - v.y; // 0 overhanging brow arch .. 1 pointed back tail
    const a = u * 2.28;
    const archR = 0.148 * (1 - t * t * t);
    const browDip = (1 - Math.abs(u)) * 0.022 * (1 - t);
    const X = x + Math.sin(a) * archR;
    const Y = y + 0.018 + Math.cos(a) * archR * 1.04 - browDip - t * 0.028;
    const Z = z + 0.132 - t * 0.27 - t * t * 0.08 + Math.cos(a) * 0.025 * (1 - t);
    v.set(X, Y, Z);
  });
  const trimCol: Rgb | null = col2 !== col ? [col2[0] * 1.15, col2[1] * 1.1, col2[2] * 1.05] : null;
  const halfN = pos.count;
  let vi = 0;
  // stay on SKIN.cloth (0) so vertex interpolation never crosses SKIN.glow (2)
  const out: [number, number, number, number] = [0, 0, 0, SKIN.cloth];
  const paint = (): readonly [number, number, number, number] => {
    const k = vi++;
    if (trimCol && rimFlag[k % halfN]) {
      out[0] = trimCol[0];
      out[1] = trimCol[1];
      out[2] = trimCol[2];
      return out;
    }
    const shade = k >= halfN ? 0.45 : 1; // dark shadowed inner cowl lining
    out[0] = col[0] * shade;
    out[1] = col[1] * shade;
    out[2] = col[2] * shade;
    return out;
  };
  F.parts.push(tagBy(twoSided(cowl, 0.008), PART.head, paint));
  // shoulder cowl drape connecting hood cleanly into mantle
  F.rag(0.135, 0.215, 0.14, [x, y - 0.085, z - 0.025], PART.torso, col, { open: 1.55, sz: 0.78, seg: 12, rows: 2 });
}

export function wound(F: Prims, o: { p: Vec3; s?: number; part?: number }): void {
  const { p, s = 1, part = PART.torso } = o;
  F.B([0.045 * s, 0.055 * s, 0.025 * s], p, part, F.C.blood, SKIN.cloth, 0.3, [8, 6]);
}
