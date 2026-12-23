// What the widow's shows are built from: drops that fly, crowns of blood, thorns of it, and swarms.
import { dice } from '../fx/dice.ts';
import type { Tint } from '../fx/fire-stage.ts';
import { groundY } from '../world/heights.ts';
import type { Brood } from './brood.ts';
import { crag, scatter } from './crags.ts';
import { spent, TAU } from './show-kit.ts';

type Point = readonly [number, number, number];
export const ROSE: Tint = [1, 0.06, 0.07];
/** Blood as fine as mist. */
export const BLOOD_MIST: Tint = [0.3, 0.012, 0.018];
/** `n` drops thrown from p at up to `speed`; `yaw`, if given, is where most of them go. */
export function bloodSpray(
  s: Brood,
  p: Point,
  b: number,
  n: number,
  speed: number,
  size: number,
  seed: number,
  yaw?: number,
): void {
  if (b <= 0 || b > 1.5) return;
  for (let i = 0; i < n; i++) {
    const j = seed + i * 7;
    const turn = yaw === undefined ? dice(j, 1) * TAU : yaw + (dice(j, 1) - 0.5) * 1.3;
    const v = speed * (0.2 + 0.8 * dice(j, 2));
    const lift = speed * (0.15 + 0.85 * dice(j, 3));
    const [x, z] = [p[0] + Math.sin(turn) * v * b, p[2] + Math.cos(turn) * v * b];
    const y = p[1] + lift * b - 11 * b * b;
    if (y < groundY(x, z)) continue;
    const own = size * (0.25 + 0.75 * dice(j, 4) ** 2);
    s.sang.blood.gob(x, y, z, Math.sin(turn) * v, lift - 22 * b, Math.cos(turn) * v, own, 0.8);
  }
}
/** A ring of blood torn up `r` metres round (x, z). */
export function bloodCrown(
  s: Brood,
  x: number,
  z: number,
  b: number,
  r: number,
  high: number,
  seed: number,
  out = 2,
): void {
  if (b <= 0) return;
  const life = { age: b, rise: 0.09, hang: 0.07, fall: 0.5, run: 0 };
  s.sang.blood.curtain({ x, z, yaw: 0, rx: r, rz: r, high, out, seed, ...life });
}
/** `n` thorns of crystal round (x, z) that point outwards and burst after `stands` seconds. */
export function thorns(
  s: Brood,
  x: number,
  z: number,
  b: number,
  w: { r: number; n: number; long: number; stands: number; lean?: number },
  seed: number,
): void {
  if (b <= 0 || b > w.stands + 2.8) return;
  for (let i = 0; i < w.n; i++) {
    const j = seed + i * 11;
    const turn = ((i + dice(j, 1)) / w.n) * TAU;
    const far = w.r * Math.sqrt(dice(j, 2));
    const long = w.long * (0.45 + 0.55 * dice(j, 3)) * (1 - 0.35 * (far / w.r));
    const own = { turn, lean: (w.lean ?? 0.5) * (0.3 + far / w.r), long, slim: 0.8, stands: w.stands, pieces: 4 };
    crag(s, x + Math.sin(turn) * far, z + Math.cos(turn) * far, b - 0.1 * dice(j, 4), { ...own, red: true }, j);
  }
}
/** Red crystal flying to pieces at p. */
export function shards(s: Brood, p: Point, b: number, n: number, speed: number, size: number, seed: number): void {
  scatter(s, p, b, { n, speed, size, red: true, heat: 0.6 }, seed);
}
/** Mist rolling out from p. */
export function mist(s: Brood, p: Point, b: number, n: number, far: number, size: number, seed: number): void {
  if (b <= 0 || b > 1.4) return;
  for (let i = 0; i < n; i++) {
    const turn = ((i + dice(seed + i, 1)) / n) * TAU;
    const r = far * spent(b * 4) * (0.5 + 0.6 * dice(seed + i, 2));
    s.dust(
      p[0] + Math.sin(turn) * r,
      p[1] + b,
      p[2] + Math.cos(turn) * r,
      size * (0.6 + b),
      seed + i,
      0.1 + b * 0.62,
      BLOOD_MIST,
    );
  }
}
/** Bat `i` of a swarm on its way from a to b, `u` 0..1, reeling `wide` metres about the way. */
export function batFlight(
  s: Brood,
  a: Point,
  b: Point,
  u: number,
  wide: number,
  size: number,
  j: number,
  left: number,
): void {
  const v = u * u * (3 - 2 * u);
  const w = wide * Math.sin(Math.PI * Math.min(1, Math.max(0, u)));
  const [p, q] = [dice(j, 5) * TAU, u * (5 + 5 * dice(j, 6))];
  const x = a[0] + (b[0] - a[0]) * v + w * Math.sin(p + q);
  const z = a[2] + (b[2] - a[2]) * v + w * Math.cos(p + q * 0.8);
  const y = a[1] + (b[1] - a[1]) * v + w * 0.6 * Math.sin(p * 2 + q);
  s.sang.bat(x, y, z, size * (0.6 + 0.7 * dice(j, 7)), j, left);
}
