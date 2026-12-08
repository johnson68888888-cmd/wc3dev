// Figure body: anatomically shaped torso, hips, neck, sculpted head (living / zombie face) and hair.
import { fbm3, rng, smooth } from '@wc3dev/core';
import type { Rgb, Vec3 } from '@wc3dev/procgeo';
import type * as THREE from 'three/webgpu';
import type { Prims } from './prims.ts';
import { PART, SKIN } from './rig.ts';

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

/** Sculpted athletic torso from waist (~0.98) to shoulders (~1.50): V-taper, pectorals, spine groove. */
export function torso(F: Prims, o: TorsoOpts): void {
  const {
    col,
    skin = SKIN.cloth,
    y = 1.23,
    w = 0.21,
    h = 0.275,
    d = 0.132,
    hunch = 0,
    belly = 0,
    chest = 0.16,
    lump = 0.04,
  } = o;
  const shape = (v: THREE.Vector3): void => {
    const yy = v.y;
    const sh = smooth(-0.45, 0.55, yy);
    const trap = smooth(0.68, 1.0, yy);
    let X = v.x * (0.68 + 0.46 * sh - 0.32 * trap);
    let Z = v.z * (0.8 + 0.24 * sh - 0.12 * trap);
    const pec = Math.exp(-((yy - 0.34) ** 2) * 9);
    const stern = 1 - 0.16 * Math.exp(-((v.x * 4.5) ** 2));
    if (Z > 0) Z += chest * pec * stern * Z + belly * Math.exp(-((yy + 0.45) ** 2) * 4) * Z;
    if (Z < 0) Z -= (0.14 * Math.exp(-((yy - 0.35) ** 2) * 6) - 0.08 * Math.exp(-((v.x * 5) ** 2))) * Z;
    const s = 1 + lump * fbm3(v.x * 3 + 1, yy * 3, v.z * 3, 2);
    X *= w * s;
    const Y = yy * h * s - hunch * Math.max(0, yy) ** 2 * 0.05;
    Z = Z * d * s + hunch * Math.max(0, yy) ** 1.5 * 0.18;
    v.set(X, Y, Z);
  };
  F.D(shape, [0, y, 0], PART.torso, col, skin, [20, 15]);
}

export function hips(F: Prims, o: { col: Rgb; skin?: number; y?: number; w?: number; h?: number; d?: number }): void {
  const { col, skin = SKIN.cloth, y = 0.96, w = 0.175, h = 0.12, d = 0.122 } = o;
  const shape = (v: THREE.Vector3): void => {
    const flare = 1 - 0.12 * smooth(0.2, 0.95, v.y);
    v.set(v.x * w * flare, v.y * h, v.z * d * (v.z < 0 ? 1.08 : 0.96));
  };
  F.D(shape, [0, y, 0], PART.torso, col, skin, [14, 9]);
}

export function neck(F: Prims, o: { col: Rgb; skin?: number; r?: number; top?: Vec3 }): void {
  const { col, skin = SKIN.skin, r = 0.06, top = [0, 1.58, 0.02] } = o;
  F.T([[0, 1.44, 0], top], (t) => r * (1.14 - 0.22 * t), PART.torso, col, skin, { tub: 3, rad: 8 });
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
  /** optional chin / jaw beard colour */
  beard?: Rgb | null;
  /** optional stubble shadow over the jaw and upper lip */
  stubble?: Rgb | null;
  /** optional moustache colour */
  moustache?: Rgb | null;
};

export function head(F: Prims, o: HeadOpts): void {
  const { col, p = [0, 1.63, 0.025], s = 1.0, zombie = false, nose = true, ears = true } = o;
  const r = 0.1 * s;
  F.D(headShape(r, zombie), p, PART.head, col, SKIN.skin, [16, 12]);
  const f = (x: number, y: number, z: number): Vec3 => [p[0] + x * s, p[1] + y * s, p[2] + z * s];
  if (nose) noseMesh(F, col, s, f);
  if (ears) earsMesh(F, col, s, f);
  if (zombie) zombieFace(F, col, s, o.jaw ?? 0, f);
  else if (o.eyes !== false) F.fine(() => livingFace(F, col, o.brow ?? HAIR_DARK, o.beard ?? null, s, f));
  if (!zombie) F.fine(() => facialHair(F, o.stubble ?? null, o.moustache ?? null, s, f));
}

function headShape(r: number, zombie: boolean): (v: THREE.Vector3) => void {
  return (v) => {
    const low = smooth(-0.1, -0.92, v.y);
    const chin = smooth(-0.55, -1.0, v.y) * smooth(0.2, 0.85, v.z);
    let X = v.x * 0.9 * (1 - 0.26 * low);
    const Y = v.y * 1.08;
    let Z = v.z * (v.z > 0 ? 1 - 0.08 * low + 0.08 * chin : 1.08);
    if (zombie) X *= 1 - 0.14 * Math.exp(-((v.y + 0.2) ** 2) * 10) * smooth(0.2, 0.8, v.z);
    // brow ridge & subtle cheekbones
    Z += 0.12 * Math.exp(-((v.y - 0.28) ** 2) * 24) * smooth(0.35, 0.9, v.z);
    X *= 1 + 0.06 * Math.exp(-((v.y + 0.04) ** 2) * 20) * smooth(0.1, 0.7, v.z);
    const k = 1 + 0.03 * fbm3(v.x * 3, v.y * 3 + 9, v.z * 3, 2);
    v.set(X * r * k, Y * r * k, Z * r * 1.02 * k);
  };
}

function noseMesh(F: Prims, col: Rgb, s: number, f: (x: number, y: number, z: number) => Vec3): void {
  F.fine(() => {
    F.T([f(0, 0.02, 0.095), f(0, -0.015, 0.112)], (t) => (0.011 + 0.005 * t) * s, PART.head, col, SKIN.skin, {
      tub: 2,
      rad: 6,
      lump: 0.02,
    });
  });
}

function earsMesh(F: Prims, col: Rgb, s: number, f: (x: number, y: number, z: number) => Vec3): void {
  F.fine(() => {
    for (const sx of [-1, 1]) {
      F.B([0.013 * s, 0.03 * s, 0.022 * s], f(sx * 0.088, 0.0, -0.005), PART.head, col, SKIN.skin, 0.08, [6, 5]);
    }
  });
}

const HAIR_DARK: Rgb = [0.065, 0.042, 0.028];
const EYE_WHITE: Rgb = [0.52, 0.49, 0.44];

/** Eye sockets, whites, irises, sculpted brows, lips and optional beard on a living head. */
function livingFace(
  F: Prims,
  col: Rgb,
  brow: Rgb,
  beard: Rgb | null,
  s: number,
  f: (x: number, y: number, z: number) => Vec3,
): void {
  const shade: Rgb = [col[0] * 0.54, col[1] * 0.48, col[2] * 0.44];
  const lips: Rgb = [col[0] * 0.64, col[1] * 0.38, col[2] * 0.35];
  for (const sx of [-1, 1]) {
    F.B([0.024 * s, 0.015 * s, 0.008 * s], f(sx * 0.034, 0.018, 0.088), PART.head, shade, SKIN.skin, 0, [6, 4]);
    F.B([0.016 * s, 0.0085 * s, 0.005 * s], f(sx * 0.034, 0.017, 0.094), PART.head, EYE_WHITE, 0, 0, [6, 4]);
    F.B([0.008 * s, 0.008 * s, 0.004 * s], f(sx * 0.033, 0.017, 0.099), PART.head, F.C.dark, 0, 0, [5, 4]);
    F.box(0.036 * s, 0.01 * s, 0.014 * s, f(sx * 0.035, 0.036, 0.096), PART.head, brow, [0, 0, sx * 0.1]);
  }
  F.B([0.022 * s, 0.0045 * s, 0.006 * s], f(0, -0.042, 0.092), PART.head, lips, SKIN.skin, 0.04, [6, 4]);
  if (beard) {
    // jaw-hugging sculpted beard contoured to the chin rather than a round blob
    F.D(
      (v) => {
        const taper = 1 - 0.35 * Math.max(0, -v.y);
        v.set(v.x * 0.064 * s * taper, v.y * 0.048 * s, Math.max(v.z, -0.2) * 0.062 * s);
      },
      f(0, -0.062, 0.042),
      PART.head,
      beard,
      SKIN.cloth,
      [10, 7],
    );
  }
}

/** Stubble shell hugging the jaw, chin and upper lip; a drooping two-lobed moustache under the nose. */
function facialHair(
  F: Prims,
  stubble: Rgb | null,
  moustache: Rgb | null,
  s: number,
  f: (x: number, y: number, z: number) => Vec3,
): void {
  if (stubble) {
    F.D(
      (v) => {
        const jaw = Math.max(0, -v.y);
        v.set(v.x * 0.083 * s, v.y * 0.052 * s, (v.z * 0.5 + 0.5) * 0.064 * s * (0.75 + 0.25 * jaw));
      },
      f(0, -0.048, 0.03),
      PART.head,
      stubble,
      SKIN.skin,
      [10, 6],
    );
  }
  if (moustache) {
    for (const sx of [-1, 1])
      F.T(
        [f(sx * 0.004, -0.026, 0.104), f(sx * 0.024, -0.032, 0.098), f(sx * 0.032, -0.05, 0.09)],
        (t) => (0.007 - 0.004 * t) * s,
        PART.head,
        moustache,
        SKIN.cloth,
        { tub: 3, rad: 5, lump: 0 },
      );
  }
}

function zombieFace(F: Prims, col: Rgb, s: number, jaw: number, f: (x: number, y: number, z: number) => Vec3): void {
  const C = F.C;
  for (const sx of [-1, 1]) {
    F.B([0.03 * s, 0.024 * s, 0.02 * s], f(sx * 0.038, 0.028, 0.088), PART.head, C.dark, 0, 0.1, [7, 5]);
    F.B([0.012 * s, 0.012 * s, 0.012 * s], f(sx * 0.038, 0.028, 0.098), PART.head, C.white, SKIN.glow, 0, [6, 5]);
  }
  F.B([0.045 * s, 0.03 * s + jaw * 0.3, 0.03 * s], f(0, -0.065 - jaw * 0.3, 0.075), PART.head, C.dark, 0, 0.15, [8, 6]);
  F.B([0.055 * s, 0.025 * s, 0.055 * s], f(0, -0.1 - jaw, 0.045), PART.head, col, SKIN.skin, 0.12, [8, 6]);
  F.fine(() => {
    const ridge: Rgb = [col[0] * 0.8, col[1] * 0.8, col[2] * 0.8];
    for (let i = -2; i <= 2; i++) {
      F.B([0.007 * s, 0.012 * s, 0.006 * s], f(i * 0.014, -0.05, 0.1), PART.head, C.bone, 0, 0, [4, 3]);
    }
    for (let i = -1.5; i <= 1.5; i++) {
      F.B([0.006 * s, 0.01 * s, 0.005 * s], f(i * 0.013, -0.082 - jaw, 0.095), PART.head, C.bone, 0, 0.2, [4, 3]);
    }
    // torn left cheek showing the back teeth
    F.B([0.018 * s, 0.012 * s, 0.012 * s], f(-0.056, -0.045, 0.072), PART.head, C.dark, 0, 0.25, [6, 4]);
    for (let i = 0; i < 3; i++)
      F.B([0.004 * s, 0.007 * s, 0.004 * s], f(-0.048 - i * 0.008, -0.045, 0.081), PART.head, C.bone, 0, 0, [4, 3]);
    for (const sx of [-1, 1]) {
      F.B([0.032 * s, 0.011 * s, 0.016 * s], f(sx * 0.04, 0.052, 0.094), PART.head, ridge, SKIN.skin, 0.2, [6, 4]);
      F.B([0.006 * s, 0.009 * s, 0.004 * s], f(sx * 0.008, -0.018, 0.112), PART.head, C.dark, 0, 0, [4, 3]);
    }
  });
}

/** Zombie hair: a few matted patches on a balding scalp with lank strands hanging from them. */
function lankHair(F: Prims, col: Rgb, p: Vec3, seed: number): void {
  const R = rng(seed + 3);
  const scalp = (a: number, e: number, r: number): Vec3 => [
    p[0] + Math.sin(a) * Math.cos(e) * r,
    p[1] + 0.01 + Math.sin(e) * r * 1.05,
    p[2] - 0.02 + Math.cos(a) * Math.cos(e) * r,
  ];
  for (let i = 0; i < (F.lo ? 2 : 3); i++) {
    const a = Math.PI + (R() - 0.5) * 3.6;
    F.B([0.042, 0.016, 0.042], scalp(a, 0.5 + R() * 0.6, 0.088), PART.head, col, 0, 0.45, [7, 4]);
  }
  F.fine(() => {
    for (let i = 0; i < 11; i++) {
      const a = Math.PI + (R() - 0.5) * 4.2;
      const e = 0.15 + R() * 0.9;
      const root = scalp(a, e, 0.1);
      const out = [Math.sin(a) * 0.02, 0, Math.cos(a) * 0.02];
      const len = 0.06 + R() * 0.09;
      const pts: Vec3[] = [
        root,
        [root[0] + out[0], root[1] - len * 0.35, root[2] + out[2]],
        [root[0] + out[0] * 1.4 + (R() - 0.5) * 0.02, root[1] - len, root[2] + out[2] * 1.4 - 0.01],
      ];
      F.T(pts, (t) => 0.0065 * (1 - 0.7 * t), PART.head, col, 0, { tub: 3, rad: 4, lump: 0.1 });
    }
  });
}

export type HairOpts = { col: Rgb; p?: Vec3; style?: 'short' | 'long' | 'tufts'; seed?: number };

/** Hair: 'tufts' (zombie: matted patches, lank strands), 'short' (crop + sides), 'long' (crown + back fall). */
export function hair(F: Prims, o: HairOpts): void {
  const { col, p = [0, 1.63, 0.025], style = 'short', seed = 0 } = o;
  if (style === 'tufts') {
    lankHair(F, col, p, seed);
    return;
  }
  F.B(
    [0.1, 0.072, 0.105],
    [p[0], p[1] + 0.045, p[2] - 0.015],
    PART.head,
    col,
    0,
    style === 'long' ? 0.22 : 0.12,
    [12, 8],
  );
  F.B([0.092, 0.068, 0.055], [p[0], p[1] - 0.015, p[2] - 0.062], PART.head, col, 0, 0.12, [10, 7]);
  if (style === 'long') F.B([0.098, 0.12, 0.048], [p[0], p[1] - 0.05, p[2] - 0.078], PART.head, col, 0, 0.25, [10, 8]);
}
