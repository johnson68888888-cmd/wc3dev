// Structural kit parts: stone foundations, timber-framed walls, gable and hip roofs, crenels, ladders.
import { hypot, rng } from '@wc3dev/core';
import { prismGeo, smoothNormals, type Vec3, xf } from '@wc3dev/procgeo';
import * as THREE from 'three/webgpu';
import type { Kit } from './kit.ts';
import { rotY } from './turn.ts';
import type { MatRef, OptMat } from './types.ts';

const ZERO: Vec3 = [0, 0, 0];

export type FoundationOpts = {
  w: number;
  d: number;
  h?: number;
  y?: number;
  x?: number;
  z?: number;
  mat?: MatRef;
  block?: number;
  seed?: number;
};

/** Ring of irregular stone blocks around a w x d footprint, height h. */
export function foundation(k: Kit, o: FoundationOpts): void {
  const { w, d, h = 0.4, y = 0, x = 0, z = 0, mat: m = 'rock', block = 0.55, seed = 1 } = o;
  const R = rng(seed);
  const run = (len: number, place: (c: number, l: number) => void): void => {
    let s = -len / 2;
    while (s < len / 2 - 0.05) {
      const l = Math.min(len / 2 - s, block * (0.7 + 0.6 * R()));
      place(s + l / 2, l);
      s += l;
    }
  };
  k.box(m, w - 0.3, h * 0.9, d - 0.3, [x, y + h * 0.45, z], ZERO, 0.01);
  run(w, (c, l) => {
    for (const sz of [-1, 1]) {
      const hh = h * (0.9 + 0.2 * R());
      k.box(m, l - 0.03, hh, 0.32, [x + c, y + h / 2, z + sz * (d / 2 - 0.14)], [0, (R() - 0.5) * 0.06, 0], 0.035);
    }
  });
  run(d - 0.56, (c, l) => {
    for (const sx of [-1, 1]) {
      const hh = h * (0.9 + 0.2 * R());
      k.box(m, 0.32, hh, l - 0.03, [x + sx * (w / 2 - 0.14), y + h / 2, z + c], [0, (R() - 0.5) * 0.06, 0], 0.035);
    }
  });
}

export type WallsOpts = {
  w: number;
  d: number;
  h: number;
  y?: number;
  mat?: MatRef;
  frame?: OptMat;
  post?: number;
  braces?: boolean;
  rail?: boolean;
};

/** Infill walls plus a timber frame: corner posts, sill and top plates, mid rail, diagonal braces on every face. */
export function walls(k: Kit, o: WallsOpts): void {
  const { w, d, h, y = 0, mat: m = 'plaster', frame = 'wood', post: t = 0.16, rail = true } = o;
  k.box(m, w - 0.04, h, d - 0.04, [0, y + h / 2, 0], ZERO, 0.012);
  if (!frame) return;
  const hw = w / 2;
  const hd = d / 2;
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) k.box(frame, t, h + 0.04, t, [sx * hw, y + h / 2, sz * hd], ZERO, 0.01);
  for (const yy of [y + t / 2, y + h - t / 2].concat(rail ? [y + h * 0.5] : [])) {
    for (const sz of [-1, 1]) k.box(frame, w + t, t * 0.8, t * 0.7, [0, yy, sz * (hd + 0.01)], ZERO, 0.01);
    for (const sx of [-1, 1]) k.box(frame, t * 0.7, t * 0.8, d + t, [sx * (hw + 0.01), yy, 0], ZERO, 0.01);
  }
  if (o.braces ?? true) braces(k, frame, w, d, h, y, t, rail);
}

function braces(k: Kit, frame: MatRef, w: number, d: number, h: number, y: number, t: number, rail: boolean): void {
  const hw = w / 2;
  const hd = d / 2;
  const yb = y + (rail ? h * 0.5 : h - t);
  for (const sz of [-1, 1])
    for (const sx of [-1, 1]) {
      const a: Vec3 = [sx * (hw - t), y + t, sz * (hd + 0.02)];
      k.beam(frame, a, [sx * (hw - Math.min(w * 0.3, h * 0.45)), yb, sz * (hd + 0.02)], t * 0.6, t * 0.6);
    }
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const a: Vec3 = [sx * (hw + 0.02), y + t, sz * (hd - t)];
      k.beam(frame, a, [sx * (hw + 0.02), yb, sz * (hd - Math.min(d * 0.3, h * 0.45))], t * 0.6, t * 0.6);
    }
}

export type GableOpts = {
  w: number;
  d: number;
  h: number;
  y: number;
  x?: number;
  z?: number;
  ry?: number;
  mat?: MatRef;
  end?: OptMat;
  ridge?: OptMat;
  thick?: number;
  over?: number;
  rafters?: boolean;
};

/** Gable roof: sloped slabs, ridge beam, gable ends, rafter tails. Before ry the ridge runs along z (w = span). */
export function gable(k: Kit, o: GableOpts): void {
  const { w, d, h, y, x = 0, z = 0, ry = 0, end = null, ridge = 'wood', over = 0.35 } = o;
  const L = d + over * 2;
  const shift = (q: Vec3): Vec3 => [q[0] + x, q[1], q[2] + z];
  for (const s of [-1, 1]) gableSlope(k, o, s, shift);
  if (ridge) {
    const a = rotY([0, y + h + 0.06, -L / 2 - 0.05], ry);
    const b = rotY([0, y + h + 0.06, L / 2 + 0.05], ry);
    k.beam(ridge, shift(a), shift(b), 0.16, 0.14);
  }
  if (end)
    for (const s of [-1, 1])
      k.geo(end, prismGeo(w, h, 0.06, 0), shift(rotY([0, y, s * (d / 2 - 0.03)], ry)), [0, ry, 0]);
}

function gableSlope(k: Kit, o: GableOpts, s: number, shift: (q: Vec3) => Vec3): void {
  const { w, d, h, y, ry = 0, mat: m = 'roof', thick = 0.12, over = 0.35, rafters = true } = o;
  const half = w / 2 + over;
  const len = hypot(half, h * (half / (w / 2)));
  const ang = Math.atan2(h, w / 2);
  const L = d + over * 2;
  const cy = y + h - (half / 2) * Math.tan(ang) + thick / 2;
  k.box(m, len, thick, L, shift(rotY([s * (half / 2), cy, 0], ry)), [0, ry, -s * ang], 0.02);
  if (!rafters) return;
  const n = Math.round(L / 0.6);
  for (let i = 0; i <= n; i++) {
    const zz = -L / 2 + 0.08 + (i * (L - 0.16)) / n;
    const a = rotY([s * (w / 2 - 0.05), y + 0.04, zz], ry);
    const b = rotY([s * (half + 0.02), y + h - (half + 0.02) * Math.tan(ang) - 0.04, zz], ry);
    k.beam(k.or('wood', m), shift(a), shift(b), 0.07, 0.09, 0.005);
  }
}

export type HipOpts = {
  w: number;
  h: number;
  y: number;
  x?: number;
  z?: number;
  mat?: MatRef;
  over?: number;
  thick?: number;
  finial?: OptMat;
};

/** Pyramid (hip) roof over a w x w square with overhang and thickness; optional finial. */
export function hip(k: Kit, o: HipOpts): void {
  const { w, h, y, x = 0, z = 0, mat: m = 'roof', over = 0.3, thick = 0.1, finial = 'metal' } = o;
  const r = (w / 2 + over) * Math.SQRT2;
  const g = new THREE.ConeGeometry(r, h, 4).toNonIndexed();
  smoothNormals(g);
  k.geo(m, g, [x, y + h / 2, z], [0, Math.PI / 4, 0]);
  k.geo(m, xf(new THREE.BoxGeometry(w + over * 2, thick, w + over * 2), ZERO), [x, y - thick / 2 + 0.01, z]);
  if (!finial) return;
  k.cyl(finial, 0.03, 0.05, 0.5, [x, y + h + 0.2, z], ZERO, 6);
  k.put(finial, xf(new THREE.SphereGeometry(0.07, 8, 6), [x, y + h + 0.47, z]));
}

export type CrenelsOpts = {
  w: number;
  d: number;
  y: number;
  x?: number;
  z?: number;
  h?: number;
  t?: number;
  mat?: MatRef;
  step?: number;
};

/** Crenellated parapet around a w x d rectangle at height y. */
export function crenels(k: Kit, o: CrenelsOpts): void {
  const { w, d, y, x = 0, z = 0, h = 0.45, t = 0.3, mat: m = 'stone', step = 0.7 } = o;
  const run = (len: number, f: (c: number, l: number) => void): void => {
    const n = Math.max(2, Math.round(len / step));
    for (let i = 0; i < n; i += 1) if (i % 2 === 0 || i === n - 1) f(-len / 2 + ((i + 0.5) * len) / n, len / n);
  };
  run(w, (c, l) => {
    for (const s of [-1, 1]) k.box(m, l * 0.95, h, t, [x + c, y + h / 2, z + s * (d / 2 - t / 2)], ZERO, 0.03);
  });
  run(d, (c, l) => {
    for (const s of [-1, 1]) k.box(m, t, h, l * 0.95, [x + s * (w / 2 - t / 2), y + h / 2, z + c], ZERO, 0.03);
  });
}

export type LadderOpts = { p: Vec3; h: number; ry?: number; w?: number; mat?: MatRef; lean?: number };

/** Ladder leaning back (toward -z before ry) from foot point p. */
export function ladder(k: Kit, o: LadderOpts): void {
  const { p, h, ry = 0, w = 0.4, mat: m = 'wood', lean = 0.15 } = o;
  const top = rotY([0, h, -h * lean], ry);
  for (const s of [-1, 1]) {
    const q = rotY([(s * w) / 2, 0, 0], ry);
    k.beam(m, [p[0] + q[0], p[1], p[2] + q[2]], [p[0] + q[0] + top[0], p[1] + h, p[2] + q[2] + top[2]], 0.06, 0.06);
  }
  for (let y = 0.3; y < h - 0.1; y += 0.32) {
    const c = rotY([0, 0, -h * lean * (y / h)], ry);
    const a = rotY([-w / 2, 0, 0], ry);
    const b = rotY([w / 2, 0, 0], ry);
    const pa: Vec3 = [p[0] + c[0] + a[0], p[1] + y, p[2] + c[2] + a[2]];
    k.beam(m, pa, [p[0] + c[0] + b[0], p[1] + y, p[2] + c[2] + b[2]], 0.045, 0.045, 0);
  }
}
