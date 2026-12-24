// His armour as shot: the plates burst off in a ring of steam, hang red hot, and come home from every side.
import { PLATES_OFF } from '../data/calamity-engine.ts';
import { dice } from '../fx/dice.ts';
import { camShake } from '../render/camera.ts';
import type { Omen } from './arena.ts';
import type { Point } from './blood-solids.ts';
import type { Brood } from './brood.ts';
import { unit } from './crags.ts';
import { sparksOf, steam } from './engine-show.ts';
import { HOT } from './engine-view.ts';
import { floorY } from './lens.ts';
import { brokeAt, dustWall, type OmenShow, spent, TAU } from './show-kit.ts';

const PLATES = 34;
/** Where on him plate `i` belongs, about his middle. */
function berth(o: Omen, i: number): { turn: number; high: number } {
  return { turn: ((i * 0.618 + 0.13 * dice(o.seed + i, 1)) % 1) * TAU, high: 2.2 + 10 * dice(i, 2) };
}
/** Plate `i` when it is `out` 0..1 of its way from him; swept `round` radians about him. */
function plateAt(o: Omen, i: number, out: number, round: number): { p: Point; turn: number } {
  const { turn: own, high } = berth(o, i);
  const turn = own + round;
  const r = 1.6 + (PLATES_OFF.r * (0.62 + 0.42 * dice(i, 3)) - 1.6) * out;
  const [x, z] = [o.x + Math.sin(turn) * r, o.z + Math.cos(turn) * r];
  const hang = 1.5 + 5.5 * dice(i, 4);
  return { p: [x, floorY(x, z) + high + (hang - high) * out, z], turn };
}
export const blowoffShow: OmenShow = (s, o, now) => {
  const [gap] = o.path;
  const cut = brokeAt(o, now);
  const a = cut >= 0 ? now - cut : now;
  camShake(0.09 * Math.exp(-now * 9));
  steam(s, [o.x, o.y + 6, o.z], now, { n: 34, far: PLATES_OFF.r, size: 1.7 }, o.seed);
  dustWall(s, o.x, o.z, 3, PLATES_OFF.r - 2, now, 26, 1.2, o.seed);
  sparksOf(s, [o.x, o.y + 7, o.z], now, { n: 30, speed: 24, up: 0.6 }, o.seed);
  if (now > gap && cut < 0) return;
  const back = gap - PLATES_OFF.recall;
  const home = cut >= 0 ? 0 : unit((a - back) / PLATES_OFF.recall) ** 2.2;
  const out = spent(Math.min(a, back) * 11) * (1 - home);
  for (let i = 0; i < PLATES; i++) {
    const { p, turn } = plateAt(o, i, out, 0.5 * spent(a * 3) + 0.9 * home);
    // it tumbles out, steadies, and turns its edge to him before it comes
    const loose = Math.exp(-a * 5);
    const spin: Point = [turn + loose * 9 * dice(i, 5), 1.35 * unit((a - 0.2) * 4) + loose * 8, loose * 7 + i];
    const heat = 0.25 + 0.4 * unit(a * 2.6) + 0.2 * home;
    const y = cut >= 0 ? Math.max(floorY(p[0], p[2]) + 0.2, p[1] - 11 * cut * cut) : p[1] + 0.15 * Math.sin(a * 9 + i);
    const size = (1.5 + 1.3 * dice(i, 6)) * (cut >= 0 ? 1 - unit((cut - 1.2) / 0.6) : 1);
    s.iron.plate([p[0], y, p[2]], spin, size, cut >= 0 ? heat * Math.exp(-cut * 1.5) : heat);
    if (home > 0) streak(s, o, i, p, out);
  }
};
/** Fire behind a plate on its way home. */
function streak(s: Brood, o: Omen, i: number, p: Point, out: number): void {
  const { p: was } = plateAt(o, i, Math.min(1, out + 0.32), 0.35);
  s.iron.streak(was, p, 1.1, HOT, i);
}
/** They strike him from all sides at once. */
export const homingShow: OmenShow = (s, o, a) => {
  camShake(0.085 * Math.exp(-a * 9));
  for (let i = 0; i < 9; i++) {
    const turn = (i / 9) * TAU;
    const y = o.y + 2.5 + 9 * dice(o.seed + i, 1);
    sparksOf(
      s,
      [o.x + Math.sin(turn) * 1.8, y, o.z + Math.cos(turn) * 1.8],
      a - 0.012 * i,
      { n: 7, speed: 18, yaw: turn, up: 0.7 },
      o.seed + i * 90,
    );
  }
  dustWall(s, o.x, o.z, 3, 5, a, 18, 1.1, o.seed);
  steam(s, [o.x, o.y + 5, o.z], a, { n: 14, far: 4, size: 1.1 }, o.seed);
};
/** Seconds of the entrance: they are blown off with him, circle him, and each goes home on its own. */
const [OFF, FIRST, LAST] = [1.72, 2.62, 3.4];
/** Plates about him as he hangs in the air; `t`: seconds of the entrance, (x, y, z): his chest. */
export function circling(s: Brood, x: number, y: number, z: number, t: number, seed: number): void {
  if (t < OFF || t > LAST + 0.5) return;
  const n = 26;
  for (let i = 0; i < n; i++) {
    const due = FIRST + ((LAST - FIRST) * (i + 1)) / n;
    const b = t - due;
    const turn = i * 2.4 + 2.1 * (t - OFF) ** 1.3;
    const high = (dice(i, 1) - 0.5) * 11;
    if (b >= 0) {
      const at: Point = [x + Math.sin(turn) * 1.7, y + high * 0.6, z + Math.cos(turn) * 1.7];
      sparksOf(s, at, b, { n: 7, speed: 15, yaw: turn }, seed + i * 77);
      camShake(0.016 * Math.exp(-b * 14));
      continue;
    }
    const home = unit(1 + b / 0.16) ** 2;
    const out = spent((t - OFF) * 4) * (1 - home);
    const r = 1.7 + (6.5 + 4 * dice(i, 2)) * out;
    const p: Point = [x + Math.sin(turn) * r, y + high * (0.6 + 0.4 * out), z + Math.cos(turn) * r];
    s.iron.plate(p, [turn, 0.4 + (1 - out) * 0.5, i + t * 2 * out], 1.9 + 1.3 * dice(i, 3), 0.62);
    const tail: Point = [
      x + Math.sin(turn - 0.22) * (r + 2.4 * home),
      p[1],
      z + Math.cos(turn - 0.22) * (r + 2.4 * home),
    ];
    s.iron.streak(tail, p, 0.9, HOT, i);
  }
}
/** All of them on him: steam shoots from every seam. */
export const rearmedShow: OmenShow = (s, o, a) => {
  camShake(0.09 * Math.exp(-a * 8));
  steam(s, [o.x, o.y + 21, o.z], a, { n: 30, far: 10, size: 1.7 }, o.seed);
  sparksOf(s, [o.x, o.y + 21, o.z], a, { n: 46, speed: 26, up: 0.8 }, o.seed);
};
/** His heart strikes so hard that the dust of his landing is swept off the field. */
export const uproarShow: OmenShow = (s, o, a) => {
  camShake(0.1 * Math.exp(-a * 6));
  dustWall(s, o.x, o.z, 4, 19, a, 44, 1.9, o.seed);
  steam(s, [o.x, o.y + 9, o.z], a, { n: 18, far: 9, size: 1.5 }, o.seed);
  sparksOf(s, [o.x, o.y + 9, o.z], a, { n: 34, speed: 22, up: 0.6 }, o.seed);
};
