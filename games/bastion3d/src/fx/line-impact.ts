// A thin afterimage keeps even one-tick shots visible. Both ends come from the simulation before swap removal.

import { inView } from '../render/in-view.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { RAY } from '../units/proj-store.ts';
import { RITE } from './ritual-batch.ts';
import { TONE } from './ritual-mats.ts';
import { type Ink, ribbonPoint } from './strike-batch.ts';

const hot: Ink = [2.99, 1.96, 0.86];
const steel: Ink = [0.84, 1.28, 1.67];
const blue: Ink = [0.24, 0.53, 1.03];
const rows = Array.from({ length: 72 }, () => ({
  x: 0,
  y: 0,
  z: 0,
  tx: 0,
  ty: 0,
  tz: 0,
  time: -1,
  kind: 0,
  travel: 0,
  target: -1,
}));
type Ray = (typeof rows)[number];
let next = 0;
const start = { x: 0, y: 0, z: 0, target: -1 };
export function clearLines(): void {
  for (const a of rows) a.time = -1;
  next = 0;
}
export function lineStart(x: number, y: number, z: number, target: number): void {
  start.target = target;
  start.x = x;
  start.y = y;
  start.z = z;
}
export function lineEnd(tx: number, ty: number, tz: number, travel: number, kind: number): void {
  if (!inView(tx, tz, 3) && !inView(start.x, start.z, 3)) return;
  const a = rows[next];
  next = (next + 1) % rows.length;
  a.x = start.x;
  a.y = start.y;
  a.z = start.z;
  a.tx = tx;
  a.ty = ty;
  a.tz = tz;
  a.time = G.time;
  a.target = start.target;
  a.travel = travel;
  a.kind = kind;
}

/** Defer the first hit flash until the first visible round has arrived. Only read this step's rows. */
export function awaitingRound(id: number, alpha: number): boolean {
  let first = Number.POSITIVE_INFINITY;
  for (let j = 1; j <= rows.length; j++) {
    const a = rows[(next + rows.length - j) % rows.length];
    if (a.time !== G.time) break;
    if (a.target === id) first = Math.min(first, a.travel);
  }
  return first !== Number.POSITIVE_INFINITY && alpha / SIM_HZ < first;
}

function glints(a: Ray, t: number, fade: number, sniper: boolean): void {
  const { tx: x, ty: y, tz: z } = a;
  const yaw = Math.atan2(x - a.x, z - a.z);
  const count = sniper ? 10 : 5;
  const radius = (sniper ? 1.17 : 0.63) * Math.sqrt(t);
  const w = fade * (sniper ? 0.039 : 0.024);
  for (let j = 0; j < count; j++) {
    const angle = yaw + Math.cos(j * 2.4) * 1.32 + (j % 3 === 0 ? Math.PI : 0);
    const d = radius * (0.46 + 0.54 * Math.sin(7.12 * j + 1) ** 2);
    const dx = Math.sin(angle) * d;
    const dz = Math.cos(angle) * d;
    const dy = d * (0.21 + Math.sin(4.7 * j) * 0.96) - 0.24 * t * t;
    const c = sniper && j % 2 === 0 ? hot : steel;
    ribbonPoint(true, x + dx * 0.29, y + dy * 0.29, z + dz * 0.29, w, w, -w, c, fade);
    ribbonPoint(false, x + dx, y + dy, z + dz, 0, 0, 0, c, 0.1 * fade);
  }
}
export function drawLines(alpha: number): void {
  const clock = G.time + alpha / SIM_HZ;
  for (const a of rows) {
    const sniper = a.kind === RAY.sniper;
    const elapsed = clock - a.time;
    if (elapsed < 0 || a.time < 0) continue;
    if (elapsed < a.travel) {
      const f = elapsed / a.travel;
      streak(a.kind, a.x + (a.tx - a.x) * f, a.y + (a.ty - a.y) * f, a.z + (a.tz - a.z) * f, a.x, a.y, a.z);
      continue;
    }
    const age = (elapsed - a.travel) / (sniper ? 0.127 : 0.119);
    if (age < 0 || age >= 1) continue;
    impact(a, age, sniper);
  }
}
function impact(a: Ray, age: number, sniper: boolean): void {
  const fade = (1 - age) ** 2;
  const dx = a.tx - a.x;
  const dz = a.tz - a.z;
  const dy = a.ty - a.y;
  const width = (sniper ? 0.039 : 0.032) * Math.sqrt(fade);
  const w = width / Math.max(0.02, Math.hypot(dx, dz));
  const ink = sniper ? hot : steel;
  const f = Math.sqrt(age);
  ribbonPoint(true, a.x + f * dx, a.y + f * dy, a.z + f * dz, dz * w, width, -dx * w, ink, fade * 0.3);
  ribbonPoint(false, a.tx, a.ty, a.tz, dz * w * 0.45, width * 0.45, -dx * w * 0.45, ink, fade);
  RITE.star.face(a.tx, a.ty, a.tz, sniper ? 0.83 : 0.41, fade * (sniper ? 1.05 : 0.68), sniper ? TONE.sun : TONE.steel);
  glints(a, age, fade, sniper);
}
export function streak(i: number, x: number, y: number, z: number, sx: number, sy: number, sz: number): void {
  const sniper = i === RAY.sniper;
  const dx = x - sx;
  const dz = z - sz;
  const d = Math.max(0.001, Math.hypot(dx, dz));
  if (sniper) {
    const dy = y - sy;
    const k = 1 / Math.max(0.49, Math.hypot(dx, dy, dz));
    RITE.tracer.link(x, y, z, x + dx * k, y + dy * k, z + dz * k, 1, 1, TONE.silver);
  }
  const width = sniper ? 0.042 : 0.03;
  const span = Math.min(1, (sniper ? 8.75 : 2.65) / d);
  for (let k = 0; k <= 3; k++) {
    const t = k / 3;
    const f = sniper ? Math.min(1, 0.39 / d + span * t) : span * t;
    const w = width * (1 - t * 0.93);
    const c = sniper && k <= 1 ? hot : k <= 2 ? steel : blue;
    const px = x - dx * f;
    const py = y - (y - sy) * f;
    const pz = z - dz * f;
    ribbonPoint(k === 0, px, py, pz, (w * dz) / d, w, (-w * dx) / d, c, 1 - t);
    if (sniper && k === 0) RITE.star.face(px, py, pz, 0.139, 0.69, TONE.wind);
  }
}
