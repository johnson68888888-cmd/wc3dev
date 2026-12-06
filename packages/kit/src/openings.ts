// Wall openings: windows, doors, chimneys. p is a point on the wall surface; ry is the wall facing (0 faces +z).
import type { Vec3 } from '@wc3dev/procgeo';
import * as THREE from 'three/webgpu';
import type { Kit } from './kit.ts';
import { at } from './turn.ts';
import type { MatRef, OptMat } from './types.ts';

const ZERO: Vec3 = [0, 0, 0];

export type WindowOpts = {
  p: Vec3;
  ry?: number;
  w?: number;
  h?: number;
  frame?: MatRef;
  glass?: MatRef;
  shutters?: OptMat;
  sill?: boolean;
  bars?: boolean;
};

/** Glazed window with frame, optional cross bars, sill and open shutters. */
export function window(k: Kit, o: WindowOpts): void {
  const { p, ry = 0, w = 0.45, h = 0.55, frame = 'wood', glass = 'glow', shutters = 'planks' } = o;
  const r: Vec3 = [0, ry, 0];
  const f = 0.07;
  k.box(glass, w, h, 0.04, at(p, [0, 0, -0.005], ry), r, 0.005);
  k.box(frame, w + f * 2, f, 0.09, at(p, [0, h / 2 + f / 2, 0.02], ry), r, 0.008);
  k.box(frame, w + f * 2, f, 0.09, at(p, [0, -h / 2 - f / 2, 0.02], ry), r, 0.008);
  for (const s of [-1, 1]) k.box(frame, f, h, 0.09, at(p, [s * (w / 2 + f / 2), 0, 0.02], ry), r, 0.008);
  if (o.bars ?? true) {
    k.box(frame, 0.035, h, 0.05, at(p, [0, 0, 0.01], ry), r, 0);
    k.box(frame, w, 0.035, 0.05, at(p, [0, 0, 0.01], ry), r, 0);
  }
  if (o.sill ?? true) k.box(frame, w + 0.24, 0.06, 0.16, at(p, [0, -h / 2 - f - 0.02, 0.06], ry), r, 0.01);
  if (!shutters) return;
  for (const s of [-1, 1]) {
    const q = at(p, [s * (w * 0.75 + f + 0.03), 0, 0.05], ry);
    k.box(shutters, w / 2 + 0.02, h + 0.08, 0.04, q, [0, ry + s * 0.25, 0], 0.01);
  }
}

export type DoorOpts = {
  p: Vec3;
  ry?: number;
  w?: number;
  h?: number;
  frame?: MatRef;
  leaf?: MatRef;
  step?: OptMat;
  arch?: boolean;
  double?: boolean;
};

/** Plank door (single or double leaf) with hinges, frame, flat or arched lintel and a door step. */
export function door(k: Kit, o: DoorOpts): void {
  const { p, ry = 0, w = 0.8, h = 1.4, frame = 'wood', leaf = 'planks', step = 'rock' } = o;
  const r: Vec3 = [0, ry, 0];
  if (o.double)
    for (const s of [-1, 1]) k.box(leaf, w / 2 - 0.01, h, 0.06, at(p, [(s * w) / 4, h / 2, 0.0], ry), r, 0.01);
  else k.box(leaf, w, h, 0.06, at(p, [0, h / 2, 0.0], ry), r, 0.01);
  for (const yy of [0.25, h - 0.3]) k.box(k.or('metal', frame), w * 0.9, 0.05, 0.03, at(p, [0, yy, 0.04], ry), r, 0);
  const f = 0.12;
  for (const s of [-1, 1]) k.box(frame, f, h + f, 0.14, at(p, [s * (w / 2 + f / 2), (h + f) / 2, 0.02], ry), r, 0.01);
  if (o.arch) k.geo(frame, new THREE.TorusGeometry(w / 2 + f / 2, f / 2, 6, 12, Math.PI), at(p, [0, h, 0.02], ry), r);
  else k.box(frame, w + f * 2.6, f * 1.1, 0.16, at(p, [0, h + f / 2, 0.03], ry), r, 0.01);
  if (step) k.box(step, w + 0.5, 0.16, 0.45, at(p, [0, -p[1] + Math.max(0.08, p[1] - 0.08), 0.24], ry), r, 0.03);
}

export type ChimneyOpts = { p: Vec3; w?: number; h?: number; mat?: MatRef; cap?: MatRef };

/** Square chimney standing on p with a cap slab and a dark flue. */
export function chimney(k: Kit, o: ChimneyOpts): void {
  const { p, w = 0.45, h = 1.6, mat: m = 'stone', cap = 'rock' } = o;
  k.box(m, w, h, w, [p[0], p[1] + h / 2, p[2]], ZERO, 0.025);
  k.box(cap, w + 0.12, 0.1, w + 0.12, [p[0], p[1] + h + 0.05, p[2]], ZERO, 0.02);
  k.box(k.or('dark', cap), w * 0.6, 0.02, w * 0.6, [p[0], p[1] + h + 0.105, p[2]], ZERO, 0);
}
