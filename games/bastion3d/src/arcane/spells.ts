// What the shows of the court share: colours, curves, bursts of stars, ice and leaves.
import { dice } from '../fx/dice.ts';
import type { Tint } from '../fx/fire-stage.ts';
import { type Ink, ribbonPoint } from '../fx/strike-batch.ts';
import { camShake } from '../render/camera.ts';
import { camera } from '../render/render.ts';
import { groundY } from '../world/heights.ts';
import type { Loom } from './loom.ts';
import { wrap } from './mage-kit.ts';
import type { Sign } from './realm.ts';
import { mageBy } from './roster.ts';

export const HUES = {
  star: [1.7, 1.15, 0.5],
  arcane: [0.85, 0.42, 2.1],
  frost: [0.5, 1.05, 1.9],
  thunder: [0.75, 0.7, 2.2],
  sun: [2, 1.15, 0.34],
  fire: [2, 0.72, 0.12],
  pale: [1.25, 1.3, 1.5],
  dawn: [1.5, 1.25, 0.75],
  ink: [0.22, 0.6, 1.9],
  blood: [1.7, 0.2, 0.09],
  /** The same three as they stand in broken ground, not in the air. */
  gloom: [0.36, 0.17, 0.95],
  coal: [0.72, 0.06, 0.03],
  rift: [0.16, 0.36, 0.85],
} as const satisfies Record<string, Tint>;
export const VIOLET_BOLT: Ink = [0.62, 0.5, 2.1];
const TURN = Math.PI * 2;
export type SignShow = (l: Loom, s: Sign, a: number) => void;

/** 0..1 between two seconds, and the same eased. */
export const span = (t: number, a: number, b: number): number => Math.min(1, Math.max(0, (t - a) / (b - a)));
export const easedTo = (t: number, a: number, b: number): number => {
  const u = span(t, a, b);
  return u * u * (3 - 2 * u);
};
/** Up at once and gone within `d` seconds. */
export const flash = (a: number, d: number): number => (a < 0 || a > d ? 0 : (1 - a / d) ** 2);
export const castAhead = (s: { x: number; z: number; yaw: number }, f: number, r: number): [number, number] => [
  s.x + Math.sin(s.yaw) * f - Math.cos(s.yaw) * r,
  s.z + Math.cos(s.yaw) * f + Math.sin(s.yaw) * r,
];
export const ground = (x: number, z: number, up = 0): [number, number, number] => [x, groundY(x, z) + up, z];
export const partWay = (a: readonly number[], b: readonly number[], u: number): [number, number, number] => [
  a[0] + (b[0] - a[0]) * u,
  a[1] + (b[1] - a[1]) * u,
  a[2] + (b[2] - a[2]) * u,
];
/** `yaw`, or the other way round, and then most of the way to the eye: a picture is turned to whoever looks at it. */
export function facing(yaw: number, x: number, z: number): number {
  const eye = Math.atan2(camera.position.x - x, camera.position.z - z);
  const off = wrap(eye - yaw);
  const base = Math.abs(off) > Math.PI / 2 ? yaw + Math.PI : yaw;
  return base + wrap(eye - base) * 0.62;
}
/** The roll that tips a flat edge at (x, z), flying along `yaw`, towards whoever looks at it. */
export const leaning = (yaw: number, x: number, z: number, tilt: number): number =>
  Math.cos(yaw) * (camera.position.x - x) - Math.sin(yaw) * (camera.position.z - z) > 0 ? -tilt : tilt;
/** A jolt of the view just after a blow. */
export function jar(a: number, force: number, lasts = 0.25): void {
  if (a >= 0 && a < lasts) camShake(force * (1 - a / lasts));
}
/** Seconds since the caster of a great move fell, or -1. */
export function cutShort(who: number): number {
  const m = mageBy(who);
  return m?.clip === 'Death' ? m.t : m ? -1 : 9;
}
/** Stars thrown out of (x, y, z): `n` of them, `fast` m/s, falling. */
export function starburst(
  l: Loom,
  p: readonly number[],
  n: number,
  fast: number,
  size: number,
  tint: Tint,
  a: number,
  seed: number,
  lasts = 0.8,
  fall = 6,
): void {
  if (a < 0 || a > lasts) return;
  const floor = groundY(p[0], p[2]) + 0.06;
  for (let k = 0; k < n; k++) {
    const [d1, d2, d3] = [dice(k + seed, 301), dice(k + seed, 302), dice(k + seed, 303)];
    const life = lasts * (0.5 + 0.5 * d3);
    if (a > life) continue;
    const out = (1 - Math.exp(-3.2 * a)) * (fast / 3.2) * (0.35 + 0.65 * d2);
    const rise = (d3 * 1.3 - 0.15) * out * 0.8;
    const at = [
      p[0] + Math.cos(d1 * TURN) * out,
      Math.max(floor, p[1] + rise - 0.5 * fall * a * a),
      p[2] + Math.sin(d1 * TURN) * out,
    ];
    const blink = 0.65 + 0.35 * Math.sin(a * 34 + d2 * 40);
    l.glint(at, size * (0.5 + 0.8 * d2) * (1 - 0.5 * (a / life)), tint, (1 - a / life) * 1.5 * blink);
  }
}
/** Lumps of ice flung from (x, y, z): they tumble, land, lie and shrink. */
export function iceburst(
  l: Loom,
  p: readonly number[],
  n: number,
  fast: number,
  size: number,
  a: number,
  seed: number,
  lasts = 1.6,
): void {
  if (a < 0 || a > lasts) return;
  const floor = groundY(p[0], p[2]) + 0.08;
  for (let k = 0; k < n; k++) {
    const [d1, d2, d3] = [dice(k + seed, 311), dice(k + seed, 312), dice(k + seed, 313)];
    const [vx, vz] = [Math.cos(d1 * TURN) * fast * (0.3 + 0.7 * d2), Math.sin(d1 * TURN) * fast * (0.3 + 0.7 * d2)];
    const vy = fast * (0.35 + 0.8 * d3);
    const lands = (vy + Math.sqrt(vy * vy + 2 * 17 * Math.max(0, p[1] - floor))) / 17;
    const t = Math.min(a, lands);
    const long = size * (0.45 + d2) * (1 - easedTo(a, lasts * 0.6, lasts));
    const spin = t * (5 + 8 * d3);
    l.ice.put(
      'shard',
      [p[0] + vx * t, Math.max(floor, p[1] + vy * t - 8.5 * t * t), p[2] + vz * t],
      [Math.sin(spin) + 0.01, Math.cos(spin), d1 - 0.5],
      d1 * 9,
      long,
      long * 0.75,
      0.5 + 1.6 * flash(a, 0.5),
      0,
    );
  }
}
/** Leaves of the codex whirled round (x, y, z). */
export function leafstorm(
  l: Loom,
  p: readonly number[],
  n: number,
  r: number,
  high: number,
  t: number,
  size: number,
  heat: number,
  seed: number,
): void {
  if (size < 0.03) return;
  for (let k = 0; k < n; k++) {
    const [d1, d2, d3] = [dice(k + seed, 321), dice(k + seed, 322), dice(k + seed, 323)];
    const turn = d1 * TURN + t * (1.6 + 1.5 * d2);
    const out = r * (0.6 + 0.4 * d3);
    const up = (d2 + t * (0.1 + 0.16 * d3)) % 1;
    const fade = Math.min(1, up * 8, (1 - up) * 8);
    l.pages.put(
      [p[0] + Math.cos(turn) * out, p[1] + up * high, p[2] + Math.sin(turn) * out],
      -turn + Math.PI / 2 + d3,
      0.4 * Math.sin(t * 3 + d1 * 20),
      0.5 * (d3 - 0.5) + 0.3 * Math.sin(t * 2.2 + d2 * 20),
      size * fade * (0.7 + 0.5 * d1),
      heat,
    );
  }
}
/** A ribbon through what `at` gives for 0..1: `wide` metres at its head (1), nothing at its tail. */
export function streamer(
  at: (u: number) => readonly number[],
  n: number,
  wide: number,
  ink: Ink,
  alpha: number,
  even = false,
): void {
  if (alpha < 0.02) return;
  let was = at(0);
  for (let k = 0; k <= n; k++) {
    const u = k / n;
    const p = k ? at(u) : was;
    const q = k ? was : at(1 / n);
    const sign = k ? 1 : -1;
    const [dx, dy, dz] = [(p[0] - q[0]) * sign, (p[1] - q[1]) * sign, (p[2] - q[2]) * sign];
    const [vx, vy, vz] = [camera.position.x - p[0], camera.position.y - p[1], camera.position.z - p[2]];
    let [sx, sy, sz] = [dy * vz - dz * vy, dz * vx - dx * vz, dx * vy - dy * vx];
    const w = (wide * (even ? Math.min(1, 6 * u, 6 * (1 - u)) : u)) / (Math.hypot(sx, sy, sz) || 1);
    [sx, sy, sz] = [sx * w, sy * w, sz * w];
    ribbonPoint(k === 0, p[0], p[1], p[2], sx, sy, sz, ink, alpha * (even ? 1 : u));
    was = p;
  }
}
/** Dust driven outwards along the ground. */
export function dustWave(
  l: Loom,
  x: number,
  z: number,
  r: number,
  n: number,
  a: number,
  seed: number,
  lasts = 1,
): void {
  if (a <= 0 || a >= lasts) return;
  const out = r * (1 - Math.exp((-4 * a) / lasts));
  for (let k = 0; k < n; k++) {
    const turn = (k / n) * TURN + dice(k + seed, 331);
    const far = out * (0.75 + 0.35 * dice(k + seed, 332));
    const [px, pz] = [x + Math.cos(turn) * far, z + Math.sin(turn) * far];
    l.storm.dust(px, groundY(px, pz) + 0.4 + a, pz, 1.4 + r * 0.3 * (a / lasts), seed + k, a / lasts);
  }
}
