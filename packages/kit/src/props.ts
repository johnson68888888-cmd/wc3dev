// Props: barrels, crates, sacks, log piles, lanterns, banners, wheels, stakes. p is the point the prop stands on.
import { blobGeo, lumpy, merge, smoothNormals, twoSided, type Vec3, xf } from '@wc3dev/procgeo';
import * as THREE from 'three';
import type { Kit } from './kit.ts';
import { at, rotY } from './turn.ts';
import type { MatRef } from './types.ts';

const ZERO: Vec3 = [0, 0, 0];

export type BarrelOpts = { p: Vec3; r?: number; h?: number; mat?: MatRef; hoop?: MatRef };

export function barrel(k: Kit, o: BarrelOpts): void {
  const { p, r = 0.28, h = 0.75, mat: m = 'planks', hoop = 'metal' } = o;
  const bulge = (t: number): number => r * (0.86 + 0.14 * Math.sin(Math.PI * t));
  const profile = [0, 0.25, 0.5, 0.75, 1].map((t) => new THREE.Vector2(bulge(t), h * t - h / 2));
  k.put(m, xf(new THREE.LatheGeometry(profile, 12), [p[0], p[1] + h / 2, p[2]]));
  k.cyl(k.or('dark', m), r * 0.85, r * 0.85, 0.02, [p[0], p[1] + h - 0.005, p[2]], ZERO, 12);
  for (const t of [0.15, 0.85]) {
    const g = new THREE.TorusGeometry(bulge(t) + 0.006, 0.014, 4, 16);
    k.put(hoop, xf(g, [p[0], p[1] + h * t, p[2]], [Math.PI / 2, 0, 0]));
  }
}

export type CrateOpts = { p: Vec3; s?: number; ry?: number; mat?: MatRef; frame?: MatRef };

export function crate(k: Kit, o: CrateOpts): void {
  const { p, s = 0.6, ry = 0, mat: m = 'planks', frame = 'wood' } = o;
  const r: Vec3 = [0, ry, 0];
  k.box(m, s, s, s, [p[0], p[1] + s / 2, p[2]], r, 0.01);
  const t = 0.07;
  const e = s / 2 + 0.01 - t / 2;
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      k.box(frame, t, s + 0.02, t, at(p, [a * e, s / 2, b * e], ry), r, 0);
      k.box(frame, s + 0.02, t, t, at(p, [0, s / 2 + a * e, b * e], ry), r, 0);
      k.box(frame, t, t, s + 0.02, at(p, [a * e, s / 2 + b * e, 0], ry), r, 0);
    }
}

export type SackOpts = { p: Vec3; s?: number; mat?: MatRef; seed?: number };

export function sack(k: Kit, o: SackOpts): void {
  const { p, s = 0.3, mat: m = 'cloth', seed = 1 } = o;
  k.put(m, xf(blobGeo(lumpy(s, s * 1.2, s * 0.8, 0.15, 3, seed), 10, 8), [p[0], p[1] + s * 1.1, p[2]]));
}

export type LogsOpts = { p: Vec3; n?: number; len?: number; r?: number; ry?: number; mat?: MatRef };

/** Pile of logs lying along x (before ry): rows of decreasing count. */
export function logs(k: Kit, o: LogsOpts): void {
  const { p, n = 4, len = 2, r = 0.16, ry = 0, mat: m = 'bark' } = o;
  for (let row = 0, c = n; c > 0; row++, c--)
    for (let i = 0; i < c; i++) {
      const q = at(p, [0, r + row * r * 1.75, (i - (c - 1) / 2) * r * 2.02], ry);
      k.cyl(m, r, r * 1.05, len * (0.92 + 0.08 * Math.sin(i * 7 + row)), q, [0, ry, Math.PI / 2], 8);
    }
}

export type LanternOpts = { p: Vec3; glow?: MatRef; frame?: MatRef; post?: MatRef; h?: number };

/** Lantern, on a post of height h when h > 0. */
export function lantern(k: Kit, o: LanternOpts): void {
  const { p, glow = 'glow', frame = 'metal', post = 'wood', h = 0 } = o;
  if (h) k.cyl(post, 0.05, 0.06, h, [p[0], p[1] + h / 2, p[2]], ZERO, 6);
  const y = p[1] + h;
  k.box(glow, 0.14, 0.18, 0.14, [p[0], y + 0.12, p[2]], ZERO, 0);
  k.cone(frame, 0.13, 0.1, [p[0], y + 0.26, p[2]], 4, [0, Math.PI / 4, 0]);
  k.box(frame, 0.18, 0.03, 0.18, [p[0], y + 0.02, p[2]], ZERO, 0);
}

export type BannerOpts = {
  p: Vec3;
  h?: number;
  w?: number;
  len?: number;
  ry?: number;
  pole?: MatRef;
  cloth?: MatRef;
  top?: MatRef;
};

/** Flag on a pole; the cloth hangs toward +x of the pole (before ry). */
export function banner(k: Kit, o: BannerOpts): void {
  const { p, h = 3, w = 0.6, len = 1.1, ry = 0, pole = 'wood', cloth = 'cloth', top = 'metal' } = o;
  k.cyl(pole, 0.04, 0.05, h, [p[0], p[1] + h / 2, p[2]], ZERO, 6);
  k.put(top, xf(new THREE.ConeGeometry(0.05, 0.18, 6), [p[0], p[1] + h + 0.09, p[2]]));
  const bar = rotY([w / 2, 0, 0], ry);
  k.box(pole, 0.03, 0.03, w + 0.1, [p[0] + bar[0], p[1] + h - 0.08, p[2] + bar[2]], [0, ry + Math.PI / 2, 0], 0);
  const c = rotY([w / 2 + 0.03, 0, 0], ry);
  const g = flagGeo(w, len);
  k.put(cloth, twoSided(xf(g, [p[0] + c[0], p[1] + h - 0.1 - len / 2, p[2] + c[2]], [0, ry, 0]), 0.004));
}

/** Rippled cloth with the bottom middle pulled up into a swallow tail. */
function flagGeo(w: number, len: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, len, 4, 6);
  const pp = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pp.count; i++) {
    const yy = pp.getY(i);
    pp.setZ(i, 0.05 * Math.sin(pp.getX(i) * 6 + yy * 3));
    if (yy < -len / 2 + 0.01 && Math.abs(pp.getX(i)) < 0.01) pp.setY(i, yy + 0.18);
  }
  smoothNormals(g);
  return g;
}

export type WheelOpts = { p: Vec3; r?: number; ry?: number; mat?: MatRef; rim?: MatRef };

export function wheel(k: Kit, o: WheelOpts): void {
  const { p, r = 0.45, ry = 0, mat: m = 'wood', rim = 'metal' } = o;
  k.put(rim, xf(new THREE.TorusGeometry(r, 0.035, 5, 18), p, [0, ry, 0]));
  k.put(m, xf(new THREE.TorusGeometry(r - 0.05, 0.03, 4, 18), p, [0, ry, 0]));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI;
    const d = rotY([Math.cos(a) * (r - 0.05), Math.sin(a) * (r - 0.05), 0], ry);
    k.beam(m, [p[0] - d[0], p[1] - d[1], p[2] - d[2]], [p[0] + d[0], p[1] + d[1], p[2] + d[2]], 0.04, 0.03, 0);
  }
  k.cyl(m, 0.07, 0.07, 0.14, p, [Math.PI / 2, ry, 0], 8);
}

export type StakeOpts = { p: Vec3; h?: number; r?: number; mat?: MatRef; tip?: number; seed?: number };

/** Sharpened stake standing at p (palisades, fences). */
export function stake(k: Kit, o: StakeOpts): void {
  const { p, h = 1.6, r = 0.12, mat: m = 'bark', tip = 0.35, seed = 0 } = o;
  k.put(m, xf(stakeGeo(h, r, seed, tip), p));
}

/** Sharpened stake geometry, base at y = 0; seed turns it around y. */
export function stakeGeo(h: number, r: number, seed: number, tip = 0.35): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r * 0.9, r, h, 7, 2);
  g.translate(0, h / 2, 0);
  const t = new THREE.ConeGeometry(r * 0.9, tip, 7);
  t.translate(0, h + tip / 2, 0);
  return merge([xf(g, ZERO, [0, seed, 0]), xf(t, ZERO, [0, seed, 0])]);
}
