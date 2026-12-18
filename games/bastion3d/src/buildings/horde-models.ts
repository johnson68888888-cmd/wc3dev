// Living buildings in Kit: a folded stomach with a recessed throat, ossified hooks and tendons. Front is +z.
import { TAU } from '@wc3dev/core';
import type { Kit } from '@wc3dev/kit';
import { blobGeo, lumpy, tubeGeo, type Vec3 } from '@wc3dev/procgeo';
import { HORDE_ART, type HordeKey, type TISSUE } from '../data/horde-art.ts';
import { HORDE_TABLE } from '../data/horde-buildings.ts';

type Skin = keyof typeof TISSUE;
const { sin, cos } = Math;
const polar = (a: number, r: number, y: number): Vec3 => [sin(a) * r, y, cos(a) * r];

function bulb(k: Kit, mat: Skin, p: Vec3, x: number, y: number, z: number, tilt = 0): void {
  k.geo(mat, blobGeo(lumpy(x, y, z, 0.09, 2, p[0]), 10, 7), p, [0, 0, tilt]);
}
function hook(k: Kit, points: Vec3[], r: number, tub = 9): void {
  k.put(
    'ivory',
    tubeGeo(points, (t) => r * (1 - t ** 1.55) ** 0.82, { tub, rad: 7, lump: 0.12, ridge: 0.065, rf: 3 }),
  );
}
function strand(k: Kit, mat: Skin, points: Vec3[], r: number, loop = false): void {
  k.put(
    mat,
    tubeGeo(points, (t) => r * (loop ? 1 : 1 - t * 0.55), { tub: points.length * 2, rad: 5, closed: loop }),
  );
}

/** Lip points are shared by the skin, gum and teeth. One side of the mouth splits and sags toward the viewer. */
function lip(a: number, king: boolean): Vec3 {
  const r = (king ? 1.22 : 0.83) * (1 + 0.08 * sin(3 * a) + 0.05 * cos(5 * a));
  return [r * sin(a) + 0.18, 4.14 - 0.42 * cos(a) + 0.13 * sin(5 * a) + 0.08 * cos(9 * a), r * cos(a) + 0.12];
}
function stomach(k: Kit, r: number, king: boolean): void {
  // Sample a continuous cross-section from the foot over the shoulder and back down inside the mouth.
  const geo = blobGeo(
    (v) => {
      const i = Math.round((Math.acos(-v.y) * 12) / Math.PI);
      const a = Math.atan2(v.x, v.z);
      const [x, y, z] = lip(a, king);
      if (i >= 9) {
        const f = [1, 0.86, 0.65, 0][i - 9];
        v.set(x * f, y - [0, 0.15, 0.55, 0.8][i - 9], z * f);
        return;
      }
      const t = i / 9;
      const fat = 1 + 0.073 * sin(3 * a + 3 * t) + 0.045 * sin(7 * a - 5 * t) + 0.032 * cos(11 * a + t);
      const w = [0, 0.81, 0.86, 0.82, 0.84, 0.78, 0.7, 0.62, 0.52][i] * r * fat;
      v.set(
        w * sin(a) + t * t * 0.17,
        Math.max(0, (i - 1) * 0.49 + (y - 4.14) * t * t + 0.13 * sin(3 * a + i) * t),
        w * cos(a) + 0.11 * t,
      );
    },
    36,
    12,
  );
  k.put('flesh', geo);
  const maw = king ? 1.14 : 0.78;
  k.geo('maw', blobGeo(lumpy(maw, 0.21, maw, 0.08), 20, 6), [0.18, 3.9, 0.12], [0.39, 0, 0]);
  const loop = Array.from({ length: 27 }, (_, i) => lip((i * TAU) / 27, king));
  strand(k, 'sinew', loop, 0.14, true);
  for (let i = 0; i < 15; i++) {
    const a = (i * TAU) / 15;
    const [x, y, z] = lip(a, king);
    const h = 0.32 + 0.21 * sin(i * 2.45);
    hook(
      k,
      [
        [x, y - 0.12, z],
        [x, y + h * 0.54, z],
        [x - 0.2 * sin(a), y + h, z - 0.2 * cos(a)],
      ],
      king ? 0.148 : 0.115,
      5,
    );
  }
}

/** Offset ribs pinch the stomach, with a socket at each root and a fork of raised veins between ribs. */
function ribs(k: Kit, r: number, king: boolean): void {
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.45) * TAU) / 8;
    const side = sin(a) > 0 ? 1 : -1;
    const p = (t: number, w: number, y: number): Vec3 => polar(a + side * t, w * r, y);
    const top = 3.71 + 0.42 * cos(3 * a);
    hook(
      k,
      [p(0, 0.93, 0), p(0.05, 0.89, 1.15), p(0.05, 0.865, 2.06), p(-0.08, 0.78, 2.98), p(-0.42, 0.49, top)],
      0.225,
    );
    hook(k, [p(0.02, 0.88, 0.8), p(0.24, 0.87, 0.56), p(0.35, 0.94, 0.02)], 0.18, 6);
    const b = a + 0.36;
    const s = 0.49 + 0.12 * sin(i * 3.5);
    bulb(k, 'rot', polar(b, r * 0.71, 0.49), 0.59, 0.53, 0.59);
    bulb(k, 'flesh', polar(b, r * 0.755, 1.49 + 0.27 * sin(i)), s, 0.86, s, 0.36 * sin(i));
    bulb(k, 'egg', polar(b + 0.06, r * 0.84, 0.79), 0.29, 0.42, 0.29);
    strand(
      k,
      'sinew',
      [
        polar(b, r * 0.91, 0.25),
        polar(b - 0.13, r * 0.9, 1.2),
        polar(b + 0.06, r * 0.89, 1.82),
        polar(b + 0.14, r * 0.72, 2.6),
        lip(b, king),
      ],
      0.108,
    );
    strand(k, 'rot', [polar(b - 0.12, r * 0.9, 1.26), polar(b - 0.24, r * 0.89, 1.59), polar(a, r * 0.8, 2.12)], 0.072);
  }
}

/** Small skull relief: tapered jaw, cheekbones, slanting sockets, nasal pit and broken incisors. */
function skull(k: Kit, x: number, y: number, z: number, s: number): void {
  const p = (dx: number, dy: number, dz: number): Vec3 => [x + s * dx, y + s * dy, z + s * dz];
  bulb(k, 'ivory', p(0, 0, 0), s, s * 0.92, s * 0.64);
  bulb(k, 'ivory', p(0, -0.55, 0.27), s * 0.59, s * 0.59, s * 0.43);
  for (const d of [-1, 1]) {
    bulb(k, 'maw', p(d * 0.43, 0, 0.53), s * 0.33, s * 0.275, s * 0.15, d * 0.34);
    hook(k, [p(d * 0.46, -0.62, 0.44), p(d * 0.53, -1.38, 0.68)], s * 0.19, 4);
  }
  bulb(k, 'maw', p(0, -0.53, 0.69), s * 0.15, s * 0.21, s * 0.06);
  for (let i = -1; i <= 1; i++) k.box('ivory', s * 0.17, s * 0.34, s * 0.21, p(i * 0.2, -1, 0.56));
}
function crown(k: Kit): void {
  for (const d of [-1, 1]) {
    hook(
      k,
      [
        [d * 1.32, 2.55, 0],
        [d * 2.38, 3.53, 0],
        [d * 2.53, 4.85, -0.3],
        [d * 2.35, 5.94, -0.5],
        [d * 1.64, 6.5, -0.36],
      ],
      0.45,
      16,
    );
    hook(
      k,
      [
        [d * 1.35, 3, -1.1],
        [d * 1.58, 4.6, -1.4],
        [d * 1.15, 5.85, -1.56],
      ],
      0.36,
      10,
    );
    hook(
      k,
      [
        [d * 0.36, 2.38, 2.13],
        [d * 1.59, 2.94, 1.83],
        [d * 2.15, 3.65, 0.68],
      ],
      0.24,
    );
    skull(k, d * 1.6, 1.88, 1.91, 0.45);
  }
  hook(
    k,
    [
      [0, 3.48, -1.55],
      [0, 5.21, -1.74],
      [0, 6.3, -1.35],
    ],
    0.45,
  );
  skull(k, 0, 2.56, 2.07, 0.78);
}
function mound(k: Kit, king: boolean): void {
  const r = (king ? HORDE_TABLE.hive : HORDE_TABLE.nest).w / 2;
  stomach(k, r, king);
  ribs(k, r, king);
  if (king) crown(k);
}

function spike(k: Kit): void {
  const spine: Vec3[] = [
    [-0.15, 0, 0],
    [-0.23, 1.48, 0.06],
    [-0.09, 2.54, 0],
    [0.28, 3.38, -0.12],
    [0.73, HORDE_TABLE.spike.h, -0.16],
  ];
  k.put(
    'ivory',
    tubeGeo(spine, (t) => 0.55 * (1 - t ** 1.6), { tub: 22, rad: 9, ridge: 0.1, rf: 5, lump: 0.19 }),
  );
  for (let i = 0; i < 4; i++) {
    const y = 1.8 + i * 0.63;
    const x = -0.46 + i * 0.185;
    hook(
      k,
      [
        [x + 0.13, y, 0],
        [x - 0.28, y + 0.23, 0],
        [x - 0.23, y + 0.68, -0.08],
      ],
      0.22,
      6,
    );
  }
  bulb(k, 'rot', [0, 0.33, 0], 0.92, 0.4, 0.91);
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6 + 0.32;
    bulb(k, 'flesh', polar(a, 0.41, 0.62), 0.44, 0.65, 0.44);
    hook(k, [polar(a, 0.37, 0.19), polar(a, 0.76, 0.89), polar(a + 0.14, 0.93, 1.75 + 0.41 * sin(i * 4))], 0.25);
  }
  for (const d of [0, 0.27]) {
    const spiral = Array.from({ length: 32 }, (_, i): Vec3 => {
      const t = i / 31;
      const y = 0.43 + t * 3.2;
      const a = 16 * t + d;
      const r = 0.66 - 0.38 * t;
      return [r * sin(a) - 0.2 + 0.55 * t ** 3, y + d, r * cos(a) - 0.08 * t];
    });
    strand(k, d ? 'rot' : 'sinew', spiral, d ? 0.095 : 0.148);
  }
}

function pool(k: Kit): void {
  const rim = Array.from({ length: 24 }, (_, i) => polar((i * TAU) / 24, 1.55, 0.38 + 0.08 * cos(i * 2)));
  strand(k, 'flesh', rim, 0.36, true);
  k.geo('blood', blobGeo(lumpy(1.62, 0.18, 1.62, 0.045), 26, 8), [0, 0.42, 0]);
  for (let i = 0; i < 12; i++) {
    const a = (TAU * i) / 12;
    const h = 1.38 - 0.42 * cos(a) + 0.2 * cos(4 * a);
    hook(k, [polar(a, 1.81, 0), polar(a, 1.73, 0.8), polar(a + 0.11, 1.55, h * 0.91), polar(a + 0.16, 1.15, h)], 0.2);
    if (i % 3 === 0) continue;
    bulb(k, 'egg', polar(a + 0.24, 1.53, 0.78), 0.27, 0.37, 0.27, 0.35 * sin(i));
    bulb(k, 'sinew', polar(a + 0.39, 1.69, 0.57), 0.19, 0.24, 0.19);
  }
  for (let i = 0; i < 13; i++) {
    const s = 0.094 + (0.13 * (i % 4)) / 3;
    bulb(k, 'bubble', polar(i * 2.4, 0.27 + i * 0.071, 0.53), s, s, s);
  }
}

/** A closed pleated sac, with dark cords tracing its seams. The shader switches both layers as one. */
export function cocoon(k: Kit, key: HordeKey): void {
  const { w, h } = HORDE_TABLE[key];
  const r = w * 0.384;
  const height = h * HORDE_ART.cocoonHeight;
  const surface = (a: number, t: number): Vec3 => {
    const f = sin(t) * (1 + 0.18 * cos(t) + 0.065 * cos(7 * a));
    return polar(a + 0.31 * sin(t * 2), f * r, ((1 - cos(t)) * height) / 2);
  };
  k.put(
    'membrane',
    blobGeo((v) => v.set(...surface(Math.atan2(v.x, v.z), Math.acos(-v.y))), 28, 14),
  );
  for (let i = 0; i < 7; i++) {
    const a = (i * TAU) / 7;
    strand(
      k,
      'cord',
      Array.from({ length: 10 }, (_, j) => surface(a, 0.16 + j * 0.31)),
      r * 0.059,
    );
  }
}
export const HORDE_MODELS = {
  hive: (k: Kit) => mound(k, true),
  nest: (k: Kit) => mound(k, false),
  // Construction stand-ins only. Finished outposts use the Tripo models.
  totem(k: Kit) {
    bulb(k, 'rot', [0, 0.33, 0], 0.92, 0.38, 0.91);
    hook(
      k,
      [
        [0, 0.25, 0],
        [0, 1.8, 0],
        [0, 3.58, 0],
      ],
      0.42,
    );
    skull(k, 0, 2.8, 0.1, 0.42);
  },
  pit(k: Kit) {
    const rim = Array.from({ length: 20 }, (_, i) => polar((i * TAU) / 20, 1.12, 0.32));
    strand(k, 'flesh', rim, 0.31, true);
    for (let i = 0; i < 10; i++) {
      const a = (TAU * i) / 10;
      hook(k, [polar(a, 1.19, 0.22), polar(a, 1.2, 0.99), polar(a, 0.9, 1.58)], 0.17);
    }
  },
  spike,
  pool,
} satisfies Record<HordeKey, (k: Kit) => void>;
