// What the widow's shows are built from: drops that fly, crowns of blood, thorns of it, and swarms.
import { dice } from '../fx/dice.ts';
import type { Tint } from '../fx/fire-stage.ts';
import type { Point } from './blood-solids.ts';
import type { Brood } from './brood.ts';
import { crag, jut, scatter, unit } from './crags.ts';
import { floorY } from './lens.ts';
import { spent, TAU } from './show-kit.ts';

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
    if (y < floorY(x, z)) continue;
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
/** Bat `j` of a swarm on its way from a to b, `u` 0..1, reeling `wide` metres about the way. */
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
  const at = (k: number): [number, number, number] => {
    const v = k * k * (3 - 2 * k);
    const w = wide * Math.sin(Math.PI * unit(k));
    const [p, q] = [dice(j, 5) * TAU, k * (5 + 5 * dice(j, 6))];
    return [
      a[0] + (b[0] - a[0]) * v + w * Math.sin(p + q),
      a[1] + (b[1] - a[1]) * v + w * 0.6 * Math.sin(p * 2 + q),
      a[2] + (b[2] - a[2]) * v + w * Math.cos(p + q * 0.8),
    ];
  };
  batAlong(s, at, u, size * (0.6 + 0.7 * dice(j, 7)) * unit(left), j);
}
/** A bat somewhere on the way `at`, looking where it goes. */
export function batAlong(s: Brood, at: (u: number) => Point, u: number, wide: number, seed: number): void {
  const [p, q] = [at(u), at(u + 0.01)];
  s.sang.solid.bat(p, [q[0] - p[0], q[1] - p[1], q[2] - p[2]], wide * 1.5, seed);
}
/** `turn`, `lean`: which way it points; it goes to pieces after `stands` seconds. */
interface Spire {
  turn: number;
  lean: number;
  long: number;
  stands: number;
}
/** What a spire is worth, against what is asked for. */
const TALL = 1.5;
/** One great spire of blood, `a` seconds after it broke out of the ground. */
export function bloodSpire(s: Brood, x: number, z: number, a: number, w: Spire, seed: number): void {
  if (a <= 0 || a > w.stands + 2.8) return;
  const { turn, lean, stands } = w;
  const long = w.long * TALL;
  const way: Point = [Math.sin(turn) * Math.sin(lean), Math.cos(lean), Math.cos(turn) * Math.sin(lean)];
  const y = floorY(x, z);
  const b = a - stands;
  if (b <= 0) {
    const sunk = -long * (1.08 - jut(a));
    const heat = 0.2 + 1.4 * Math.exp(-a * 5) + 1.8 * unit(1 + b / 0.2) ** 2;
    const p: Point = [x + way[0] * sunk, y + way[1] * sunk, z + way[2] * sunk];
    s.sang.solid.spire(p, way, long, long * 0.85, dice(seed, 9) * TAU, heat);
    return;
  }
  for (const h of [0.2, 0.5, 0.8])
    shards(
      s,
      [x + way[0] * h * long, y + way[1] * h * long, z + way[2] * h * long],
      b,
      6,
      9,
      long * 0.34,
      seed + h * 90,
    );
}
/** Petals torn off a rose `r` metres wide and `high`, tumbling outwards, `b` seconds after. */
export function petalStorm(
  s: Brood,
  p: Point,
  b: number,
  w: { n: number; r: number; high: number; long: number; speed: number },
  seed: number,
): void {
  if (b <= 0 || b > 1.6) return;
  for (let i = 0; i < w.n; i++) {
    const j = seed + i * 17;
    const turn = ((i + 0.6 * dice(j, 1)) / w.n) * TAU;
    const far = w.r + w.speed * (0.6 + 0.6 * dice(j, 2)) * (1 - Math.exp(-2 * b));
    const [x, z] = [p[0] + Math.sin(turn) * far, p[2] + Math.cos(turn) * far];
    const y = p[1] + w.high * dice(j, 3) + w.speed * (0.25 + 0.4 * dice(j, 4)) * b - 13 * b * b;
    const long = w.long * (0.45 + 0.55 * dice(j, 5)) * unit((1.6 - b) * 2.2);
    const spin = b * (3 + 6 * dice(j, 6));
    s.sang.solid.petal(
      [x, Math.max(floorY(x, z) + 0.2, y), z],
      turn + Math.PI,
      spin,
      long,
      long,
      0.9 * Math.exp(-b * 2),
      i,
    );
  }
}
