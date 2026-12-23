// What the widow awake does to the world with her bare hands: torn air and furrows, a lance as long as a tower and its
// forest, a river of bats, and puppets crushed together. Her roses are in rose-show.ts.
import { LANCE, RIP, SWARM } from '../data/calamity-crimson.ts';
import { dice } from '../fx/dice.ts';
import { camShake } from '../render/camera.ts';
import {
  BLOOD_MIST,
  batAlong,
  batFlight,
  bloodCrown,
  bloodSpire,
  bloodSpray,
  mist,
  shards,
  thorns,
} from './blood-kit.ts';
import type { Point } from './blood-solids.ts';
import type { Brood } from './brood.ts';
import { from, stirred, unit } from './crags.ts';
import { floorY } from './lens.ts';
import { type OmenShow, spent, TAU } from './show-kit.ts';

/** Both hands torn apart: two huge sets of marks cross and run on, and behind them the furrows stand up. */
export const crossShow: OmenShow = (s, o, a) => {
  camShake(0.05 * Math.exp(-a * 8));
  const left = 1 - a / 0.42;
  if (left > 0)
    for (const side of [1, -1])
      for (let k = 0; k < 2; k++) {
        const [x, z] = from(o, 5 + (o.size - 6) * unit(a / 0.3 - 0.12 * k), side * 0.6);
        const p = [x, floorY(x, z) + 9, z] as const;
        s.sang.claw(p, o.yaw, side * 0.78, 17 - 3 * k, 20, left ** 0.7, o.seed + k + side);
      }
  for (let i = 0; i < 16; i++) {
    const u = (i >> 1) / 7;
    const side = i % 2 ? 1 : -1;
    const far = 4 + (o.size - 5) * u;
    // the two lines cross half way
    const [x, z] = from(o, far, side * RIP.half * 0.95 * (1 - 2 * u));
    const b = a - 0.05 - 0.2 * u;
    bloodSpray(s, [x, floorY(x, z) + 0.6, z], b, 7, 11, 0.7, o.seed + i * 11, o.yaw);
    s.hurl(x, z, 0.4, b, 2, 10, 1.2, o.seed + i * 5);
    s.dust(x, floorY(x, z) + 0.6 + b, z, 1.5 + b * 3, o.seed + i, 0.1 + b * 0.8, BLOOD_MIST);
    const w = { turn: o.yaw + side * 0.5, lean: 0.4, long: 4.5 + 5.5 * u, stands: 0.45 };
    bloodSpire(s, x, z, a - RIP.wait - 0.13 * u, w, o.seed + i * 41);
  }
  const b = a - RIP.wait;
  if (b > 0) camShake(0.045 * Math.exp(-b * 7));
};
/**
 * What the lance left in the air: three threads wound about its way, and rings that burst off it. `mid`: a place on it.
 */
function wake(
  s: Brood,
  mid: (k: number) => Point,
  u: number,
  back: number,
  a: number,
  yaw: number,
  seed: number,
): void {
  const left = 1 - a / 0.4;
  if (left <= 0) return;
  for (let k = 0; k < 3; k++)
    for (let i = 0; i < 6; i++) {
      const at = (v: number): Point => {
        const p = mid(Math.min(u, v) + back * 0.4);
        const w = v * 11 + k * 2.1 + a * 6;
        return [p[0] + Math.sin(w) * 1.1, p[1] + Math.cos(w) * 1.1, p[2] + Math.cos(w * 1.3) * 0.8];
      };
      if (u > i / 6) s.sang.strand(at(i / 6), at((i + 1) / 6), 3 * left, seed + k, 1.3 * left);
    }
  for (let i = 1; i < 4; i++) {
    const p = mid(i / 4);
    if (u > i / 4) s.sang.claw(p, yaw, i, 5 + 8 * spent(a * 9), 7, left * 0.8, seed + i, 2);
  }
}
/** Through all of them in a blink, and where it stands a forest opens round it. `path`: where it stands. */
export const lanceShow: OmenShow = (s, o, a) => {
  const [tx, tz] = o.path;
  const ty = floorY(tx, tz);
  const way: Point = [tx - o.x, ty - 2 - o.y, tz - o.z];
  const d = Math.hypot(...way);
  const u = unit(a / LANCE.flight);
  const back = 13 / d;
  const mid = (k: number): Point => [o.x + way[0] * (k - back), o.y + way[1] * (k - back), o.z + way[2] * (k - back)];
  const b = a - LANCE.flight;
  const ends = b - LANCE.blooms - 0.75;
  if (ends < 0)
    s.sang.solid.lance(mid(u), way, 32, 38, a * 9, 1.1 + 1.6 * Math.exp(-b * 6) + 1.5 * unit(1 + ends / 0.25) ** 2);
  wake(s, mid, u, back, a, Math.atan2(way[0], way[2]), o.seed);
  if (b <= 0) return;
  camShake(0.07 * Math.exp(-b * 8));
  stirred(s, tx, tz, b, 5, 18, o.seed);
  bloodCrown(s, tx, tz, b, 2.4, 8, o.seed, 5);
  bloodSpray(s, [tx, ty + 1, tz], b, 26, 16, 0.9, o.seed, Math.atan2(way[0], way[2]));
  s.sang.spill(tx, tz, o.size, o.seed, b / 6);
  forest(s, tx, tz, o.size, b - LANCE.blooms, o.seed);
  if (ends > 0) for (let i = 0; i < 6; i++) shards(s, mid(1 - i * back * 0.32), ends, 9, 11, 2.6, o.seed + i * 61);
};
/** Spires from the middle outwards, the tallest inside. */
function forest(s: Brood, x: number, z: number, r: number, b: number, seed: number): void {
  if (b <= 0) return;
  camShake(0.06 * Math.exp(-b * 7));
  for (let i = 0; i < 17; i++) {
    const j = seed + i * 31;
    const k = Math.sqrt((i + 0.6) / 17);
    const turn = i * 2.4;
    const w = { turn, lean: 0.12 + 0.5 * k, long: 11.5 - 5.5 * k + 1.6 * dice(j, 1), stands: 0.75 - 0.16 * k };
    bloodSpire(s, x + Math.sin(turn) * r * k, z + Math.cos(turn) * r * k, b - 0.15 * k, w, j);
  }
  bloodCrown(s, x, z, b, r * 0.6, 7, seed + 3, 6);
  mist(s, [x, floorY(x, z) + 1, z], b, 14, r, 2.4, seed);
}
/** She comes apart, and all of her rolls over them like a river in the air. */
export const riverShow: OmenShow = (s, o, a) => {
  const runs = SWARM.to - SWARM.from - 0.1;
  for (let i = 0; i < 250; i++) {
    const j = o.seed + i * 3;
    const late = 0.42 * dice(j, 1);
    const u = (a - late * 0.8) / (runs - 0.12 + 0.1 * dice(j, 2));
    if (u <= -0.12 || u >= 1.12) continue;
    const [side, high, wind] = [2 * dice(j, 3) - 1, dice(j, 4), dice(j, 5) * TAU];
    const at = (k: number): Point => {
      const v = unit(k);
      // out of her body, wide over them, and together again
      const wide = 1.4 + (SWARM.half + 1.6) * Math.sin(Math.PI * Math.min(1, v * 1.08)) ** 0.7;
      const [x, z] = from(o, o.size * k, side * wide + 1.1 * Math.sin(k * 13 + wind));
      const body = 2 + 15 * high;
      const low = 1.2 + 10 * high + 1.3 * Math.sin(k * 11 + wind);
      const h = body + (low - body) * unit(Math.sin(Math.PI * v) * 2.4);
      return [x, floorY(x, z) + h, z];
    };
    batAlong(s, at, u, (1.8 + 1.5 * dice(j, 6)) * unit((u + 0.12) * 9) * unit((1.12 - u) * 9), j);
  }
  bloodCrown(s, o.x, o.z, a, 2.6, 8, o.seed, 4);
  for (let i = 0; i < 12; i++) {
    const v = (i + 0.5) / 12;
    const b = a - runs * v;
    if (b <= 0) continue;
    const [x, z] = from(o, o.size * v, (dice(o.seed + i, 1) - 0.5) * SWARM.half * 1.4);
    if (b < 0.2) camShake(0.014);
    // the blood it whips up on both sides of its way
    const life = { age: b, rise: 0.1, hang: 0.08, fall: 0.6, run: 0 };
    const wall = { yaw: o.yaw, rx: SWARM.half * 0.8, rz: 2.6, high: 7 + 3 * dice(o.seed + i, 2), out: 3 };
    s.sang.blood.curtain({ x, z, ...wall, ...life, seed: o.seed + i * 3 });
    bloodSpray(s, [x, floorY(x, z) + 1.4, z], b, 9, 10, 0.7, o.seed + i * 23, o.yaw);
    if (i % 2) s.sang.spill(x, z, 4.4, o.seed + i, b / 6);
    s.dust(x, floorY(x, z) + 1 + b, z, 2 + b * 3, o.seed + i, 0.12 + b * 0.8, BLOOD_MIST);
  }
};
/** She is herself again, and what was left over bursts away from her. */
export const alightShow: OmenShow = (s, o, a) => {
  camShake(0.055 * Math.exp(-a * 7));
  bloodCrown(s, o.x, o.z, a, 3, 10, o.seed, 7);
  bloodCrown(s, o.x, o.z, a - 0.06, o.size * 0.7, 5.5, o.seed + 4, 7);
  bloodSpray(s, [o.x, o.y + 4, o.z], a, 30, 17, 0.9, o.seed);
  for (let i = 0; i < 11; i++) {
    const turn = (i / 11) * TAU;
    const w = { turn, lean: 0.75, long: 6 + 1.5 * dice(o.seed + i, 1), stands: 0.4 };
    bloodSpire(
      s,
      o.x + Math.sin(turn) * o.size * 0.72,
      o.z + Math.cos(turn) * o.size * 0.72,
      a - 0.03,
      w,
      o.seed + i * 47,
    );
  }
  for (let i = 0; i < 50; i++) {
    const j = o.seed + i * 5;
    const u = (a - 0.1 * dice(j, 1)) / (0.8 + 0.4 * dice(j, 2));
    if (u <= 0 || u >= 1) continue;
    const [turn, far] = [dice(j, 3) * TAU, 13 + 12 * dice(j, 4)];
    const to = [o.x + Math.sin(turn) * far, o.y + 9 + 16 * dice(j, 5), o.z + Math.cos(turn) * far] as const;
    batFlight(s, [o.x, o.y + 7, o.z], to, u, 3, 1.8, j, unit((1 - u) * 3));
  }
};
/** The threads bite: one splash for each. */
export const stringsShow: OmenShow = (s, o, a) => {
  for (let i = 0; i * 2 < o.path.length; i++) {
    const [x, z] = [o.path[i * 2], o.path[i * 2 + 1]];
    bloodSpray(s, [x, floorY(x, z) + 1.8, z], a - 0.05, 6, 7, 0.5, o.seed + i * 9);
    s.sang.spill(x, z, 1.7, o.seed + i, a / 5);
  }
};
/** Both fists: the heap of them is run through from every side and goes up as one fountain. */
export const crushShow: OmenShow = (s, o, a) => {
  camShake(0.08 * Math.exp(-a * 6));
  stirred(s, o.x, o.z, a, 5, 20, o.seed);
  for (let i = 0; i < 10; i++) {
    const turn = (i / 10) * TAU;
    // they lean in over the heap
    const w = { turn: turn + Math.PI, lean: 0.62, long: 9.5, stands: 0.26 };
    bloodSpire(s, o.x + Math.sin(turn) * o.size, o.z + Math.cos(turn) * o.size, a + 0.05, w, o.seed + i * 37);
  }
  const b = a - 0.24;
  bloodCrown(s, o.x, o.z, b, 3, 15, o.seed, 6);
  bloodCrown(s, o.x, o.z, b - 0.05, o.size, 8, o.seed + 4, 9);
  for (const h of [3, 8]) {
    shards(s, [o.x, o.y + h, o.z], b, 18, 17, 2.8, o.seed + h);
    bloodSpray(s, [o.x, o.y + h, o.z], b, 26, 18, 1, o.seed + h * 3);
  }
  thorns(s, o.x, o.z, b, { r: o.size, n: 14, long: 6, stands: 0.25, lean: 0.95 }, o.seed);
  mist(s, [o.x, o.y + 3, o.z], b, 18, o.size * 1.6, 3, o.seed);
  s.sang.spill(o.x, o.z, o.size * 1.3, o.seed, a / 6);
};
/** Blood runs from b to the finger at a; it hangs through until it is pulled, and beads of it hurry along. */
export function threadOf(
  s: Brood,
  a: readonly number[],
  b: readonly number[],
  pull: number,
  seed: number,
  now: number,
): void {
  const sag = 2.2 * (1 - pull);
  const at = (u: number): [number, number, number] => [
    b[0] + (a[0] - b[0]) * u,
    b[1] + (a[1] - b[1]) * u - sag * 4 * u * (1 - u) + 0.22 * Math.sin(u * 14 + now * 11 + seed),
    b[2] + (a[2] - b[2]) * u,
  ];
  const n = 6;
  for (let k = 0; k < n; k++) s.sang.strand(at(k / n), at((k + 1) / n), 1 + 0.5 * pull, seed, 0.3 + 0.7 * pull);
  for (let k = 0; k < 3; k++) {
    const u = (now * 1.8 + k / 3 + seed * 0.13) % 1;
    s.sang.blood.gob(...at(u), a[0] - b[0], a[1] - b[1], a[2] - b[2], 0.55, 1);
  }
}
/** Drops off the hem of one who hangs in the air. */
export function drip(s: Brood, x: number, y: number, z: number, now: number, seed: number): void {
  for (let i = 0; i < 7; i++) {
    const own = now * 1.1 + dice(seed + i, 1);
    const k = seed + i * 7 + Math.floor(own) * 31;
    const u = own % 1;
    const [turn, r] = [dice(k, 2) * TAU, 1.2 + 2.6 * dice(k, 3)];
    const [px, pz] = [x + Math.sin(turn) * r, z + Math.cos(turn) * r];
    const floor = floorY(px, pz);
    const h = y + 1.2 - floor - 9 * Math.max(0, u - 0.35) ** 2 * 4;
    if (h > 0) s.sang.blood.gob(px, floor + h, pz, 0, u > 0.35 ? -9 : 0, 0, 0.3 * unit(u * 4), 0.9);
    else s.sang.spill(px, pz, 0.7, k, 0.15 + (u - 0.6));
  }
}
