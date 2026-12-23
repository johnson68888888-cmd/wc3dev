// What the fallen emperor's shows are built from: crags of black glass that shoot out of the ground and come apart, and
// the fire of the sun he carries once he is awake.
import { dice } from '../fx/dice.ts';
import type { Tint } from '../fx/fire-stage.ts';
import { groundY } from '../world/heights.ts';
import type { Omen } from './arena.ts';
import { type Brood, CLOD } from './brood.ts';
import type { StoneKind } from './obsidian.ts';
import { TAU } from './show-kit.ts';

type Way = readonly [number, number, number];
export const NIGHT_COLD: Tint = [0.62, 0.6, 1];
export const NIGHT_VIOLET: Tint = [0.34, 0.1, 0.85];
export const CORONA: Tint = [1, 0.46, 0.1];
export const unit = (u: number): number => Math.min(1, Math.max(0, u));
/** Out of the ground with a jerk, a little past its height and back. */
export const jut = (t: number): number => (t <= 0 ? 0 : 1 - Math.exp(-t * 22) * Math.cos(t * 26));
/** World place `ahead` and `right` of where the record was made. */
export function from(o: Omen, ahead: number, right: number, turn = 0): [x: number, z: number] {
  const [s, c] = [Math.sin(o.yaw + turn), Math.cos(o.yaw + turn)];
  return [o.x + s * ahead - c * right, o.z + c * ahead + s * right];
}
/** `n` splinters up to `size` metres thrown from a point at up to `speed`; `up`: how steeply. `yaw`, if given: most of
 *  them go that way. `sun`: golden. */
export interface Wreck {
  n: number;
  speed: number;
  size: number;
  up?: number;
  yaw?: number;
  sun?: number;
  heat?: number;
  life?: number;
  /** Of the widow's blood, not of black glass. */
  red?: boolean;
}
export function scatter(s: Brood, p: Way, b: number, w: Wreck, seed: number): void {
  const { n, speed, size, up = 0.7, yaw, sun = 0, heat = 1, life = 2.8, red } = w;
  const glass = red ? s.sang.glass : s.glass;
  if (b <= 0 || b > life) return;
  const run = (1 - Math.exp(-1.5 * b)) / 1.5;
  for (let i = 0; i < n; i++) {
    const j = seed + i * 7;
    const turn = yaw === undefined ? dice(j, 1) * TAU : yaw + (dice(j, 1) - 0.5) * 1.5;
    const v = speed * (0.25 + 0.75 * dice(j, 2));
    const [x, z] = [p[0] + Math.sin(turn) * v * run, p[2] + Math.cos(turn) * v * run];
    const lift = speed * up * (0.1 + 0.9 * dice(j, 3));
    const long = size * (0.22 + 0.78 * dice(j, 4) ** 2) * unit((life - b - 0.5 * dice(j, 5)) * 2.4);
    const floor = groundY(x, z) + long * 0.13;
    const y = p[1] + lift * b - 10 * b * b;
    // it turns over until it lies, and then it lies flat
    const lies = unit((floor + 0.5 - y) * 1.6);
    const fell = (lift + Math.sqrt(lift * lift + 40 * Math.max(0, p[1] - floor))) / 20;
    const spin = Math.min(b, fell) * (3 + 8 * dice(j, 6)) + i;
    const [c, q] = [Math.cos(spin) * (1 - 0.88 * lies), Math.sin(spin)];
    const way = [q * Math.sin(turn + i), c + 0.08, q * Math.cos(turn + i)];
    glass.put('shard', [x, Math.max(floor, y), z], way, j, long, long * 1.15, heat * Math.exp(-b * 1.6), sun);
  }
}
/** `long` metres high, leaning `lean` towards `turn`, whole for `stands` seconds; `slim`: its width to its height. */
export interface Crag {
  kind?: StoneKind;
  turn: number;
  lean: number;
  long: number;
  slim?: number;
  stands: number;
  sun?: number;
  pieces?: number;
  fling?: number;
  red?: boolean;
}
/** One crag at (x, z), `a` seconds after it broke out of the ground. */
export function crag(s: Brood, x: number, z: number, a: number, c: Crag, seed: number): void {
  if (a <= 0) return;
  const { kind = 'spire', turn, lean, long, slim = 1, stands, sun = 0, pieces = 7, fling = 7, red } = c;
  const way: Way = [Math.sin(turn) * Math.sin(lean), Math.cos(lean), Math.cos(turn) * Math.sin(lean)];
  const y = groundY(x, z);
  const b = a - stands;
  if (b <= 0) {
    const sunk = -long * (1 - jut(a)) - long * 0.07;
    const heat = 0.25 + 2.2 * Math.exp(-a * 5) + 2.4 * unit(1 + b / 0.22) ** 2;
    const p = [x + way[0] * sunk, y + way[1] * sunk, z + way[2] * sunk];
    (red ? s.sang.glass : s.glass).put(kind, p, way, dice(seed, 9) * TAU, long, long * slim, heat, sun);
    return;
  }
  for (let k = 0; k < 2; k++) {
    const h = long * (0.22 + 0.4 * k);
    const p: Way = [x + way[0] * h, y + way[1] * h, z + way[2] * h];
    const n = Math.ceil(pieces / 2);
    scatter(
      s,
      p,
      b,
      { n, speed: fling, size: long * 0.42, up: 0.55, yaw: turn, sun, heat: red ? 0.6 : 2, red },
      seed + k * 91,
    );
  }
}
/** Fire of the corona torn up from a ring `r` metres wide, `b` seconds after; `long` stretches it along `yaw`. */
export function coronaRing(
  s: Brood,
  x: number,
  z: number,
  b: number,
  w: { r: number; high: number; long?: number; yaw?: number; out?: number },
  seed: number,
): void {
  if (b <= 0 || b > 1.1) return;
  const { r, high, long = r, yaw = 0, out = 1.6 } = w;
  s.corona.curtain({ x, z, yaw, rx: r, rz: long, high, out, age: b, rise: 0.12, hang: 0.1, fall: 0.62, run: 0, seed });
  for (let i = 0; i < 16; i++) {
    const j = seed + i * 5;
    const turn = ((i + dice(j, 1)) / 16) * TAU;
    const v = 3 + 9 * dice(j, 2);
    const lift = high * (1.2 + 1.6 * dice(j, 3));
    const [px, pz] = [x + Math.sin(turn) * (r + v * b), z + Math.cos(turn) * (r + v * b)];
    const y = groundY(px, pz) + lift * b - 11 * b * b;
    if (y < groundY(px, pz)) continue;
    const size = 0.75 * (0.3 + 0.7 * dice(j, 4) ** 2) * unit((1.1 - b) * 2.4);
    s.corona.gob(px, y, pz, Math.sin(turn) * v, lift - 22 * b, Math.cos(turn) * v, size * 0.8, 0.75 - 0.2 * b);
  }
}
/** Earth and dust thrown up at (x, z). */
export function stirred(s: Brood, x: number, z: number, b: number, size: number, n: number, seed: number): void {
  if (b <= 0) return;
  s.hurl(x, z, size * 0.4, b, n, 5 + size * 2, size * 0.45, seed);
  if (b < 1.1)
    for (let i = 0; i < 3; i++) {
      const turn = (i / 3) * TAU + seed;
      const r = size * (0.4 + 1.1 * (1 - Math.exp(-b * 5)));
      const [px, pz] = [x + Math.sin(turn) * r, z + Math.cos(turn) * r];
      s.dust(px, groundY(px, pz) + 0.4 + b, pz, size * (0.55 + b * 0.7), seed + i, 0.08 + b * 0.8, CLOD);
    }
}
