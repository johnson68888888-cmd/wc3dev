// How the fallen emperor wakes: he turns the sword on himself and burns from the wound outwards to a cinder on one
// knee. Out of the fire behind it steps what he has become, tears the molten blade out of what he was, and blows it to
// ash.
import { dice } from '../fx/dice.ts';
import { camShake } from '../render/camera.ts';
import { groundY } from '../world/heights.ts';
import type { Omen } from './arena.ts';
import type { Brood } from './brood.ts';
import { CORONA, coronaRing, from, unit } from './crags.ts';
import { brokeAt, dustWall, type OmenShow, plates, TAU } from './show-kit.ts';

/** Seconds from his first move: the sword goes in, his knee strikes the ground, the second body comes, the sword is
 * torn
 *  out. */
export const WAKING_AT = { stabbed: 0.88, knelt: 1.88, comes: 2.62, torn: 4.1, over: 5.2 } as const;

/** Fire that goes on burning on one spot from `from` to `to`. */
function blaze(
  s: Brood,
  [x, z]: readonly [number, number],
  a: number,
  [starts, ends]: readonly [number, number],
  w: { r: number; high: number },
  seed: number,
): void {
  for (let k = Math.max(0, Math.floor((a - starts) / 0.2) - 5); starts + k * 0.2 < Math.min(a, ends); k++) {
    const j = seed + k * 17;
    const [px, pz] = [x + (dice(j, 1) - 0.5) * w.r, z + (dice(j, 2) - 0.5) * w.r];
    const size = { r: w.r * (0.55 + 0.5 * dice(j, 3)), high: w.high * (0.65 + 0.5 * dice(j, 4)), out: 0.5 };
    coronaRing(s, px, pz, a - starts - k * 0.2, size, j);
  }
}
/** Sparks torn upwards off a burning body. */
function sparks(s: Brood, o: Omen, a: number, ends: number): void {
  const b = a - WAKING_AT.stabbed;
  if (b <= 0) return;
  for (let i = 0; i < 60; i++) {
    const u = (b * (0.7 + 0.5 * dice(i, 1)) + dice(i, 2)) % 1;
    if (b - u < 0 || a - u > ends) continue;
    const turn = dice(i, 3) * TAU + 1.5 * u;
    const r = 1 + 3.2 * dice(i, 4) + 2.5 * u;
    const y = o.y + 3 + 11 * dice(i, 5) + 13 * u;
    const size = 0.42 * (0.4 + 0.6 * dice(i, 6)) * (1 - u) * unit(u * 8);
    s.corona.gob(o.x + Math.sin(turn) * r, y, o.z + Math.cos(turn) * r, Math.cos(turn) * 4, 14, 0, size, 0.8);
  }
}
export const shroudShow: OmenShow = (s, o, a) => {
  const cut = brokeAt(o, a);
  if (a > WAKING_AT.over || cut >= 0) return;
  const b = a - WAKING_AT.stabbed;
  if (b <= 0) return;
  const [ex, ez] = from(o, -2, 0);
  coronaRing(s, ex, ez, b, { r: 2, high: 12, out: 3 }, o.seed);
  if (b < 0.3) s.air.glow(o.x, o.y + 11, o.z, 7, CORONA, 1 - b / 0.3);
  camShake(0.16 * Math.exp(-b * 6) + (b < 1 ? 0.02 : 0));
  sparks(s, o, a, WAKING_AT.torn);
  blaze(s, [o.x, o.z], a, [WAKING_AT.stabbed + 0.15, WAKING_AT.torn - 0.3], { r: 2.6, high: 10 }, o.seed + 50);
  const k = a - WAKING_AT.knelt;
  dustWall(s, o.x, o.z, 2, 10, k, 30, 2, o.seed);
  plates(s, o.x, o.z, 4.5, k, 11, 2.4, o.seed);
  if (k > 0) camShake(0.11 * Math.exp(-k * 7));
  // the wall of fire he comes out of
  const back = from(o, -11, 0);
  blaze(s, back, a, [WAKING_AT.comes - 0.25, WAKING_AT.comes + 0.75], { r: 5, high: 23 }, o.seed + 90);
  const t = a - WAKING_AT.torn;
  if (t <= 0) return;
  coronaRing(s, o.x, o.z, t, { r: 2.4, high: 16, out: 3 }, o.seed + 7);
  if (t < 0.3) s.air.glow(...tipOf(o), 9, CORONA, 1.1 * (1 - t / 0.3));
  camShake(0.14 * Math.exp(-t * 6));
};
const tipOf = (o: Omen): [number, number, number] => {
  const [x, z] = from(o, 4, 0);
  return [x, o.y + 14, z];
};
/** What is left of his old body, blown away ahead of him. */
function ashes(s: Brood, o: Omen, a: number): void {
  if (a > 1.8) return;
  for (let i = 0; i < 80; i++) {
    const v = 6 + 26 * dice(i, 1);
    const run = v * (1 - Math.exp(-2.2 * a)) * 0.5;
    const turn = (dice(i, 2) - 0.5) * 1.3;
    const [x, z] = from(o, run + 2 * (dice(i, 3) - 0.5), 4 * (dice(i, 4) - 0.5), turn);
    const y = groundY(x, z) + 1 + 8 * dice(i, 5) + 2.5 * a;
    s.air.dust(x, y, z, 1.6 + 2.6 * dice(i, 6) + a * 2, i, 0.08 + a * 0.5, [0.055, 0.046, 0.044]);
    if (i % 3 === 0 && a < 1) s.corona.gob(x, y, z, 0, 4, 0, 0.45 * dice(i, 7) * (1 - a), 0.7);
  }
}
/** The blade tried: a ring of fire off its edge all the way round him. */
export const ariseShow: OmenShow = (s, o, b) => {
  if (b > 3) return;
  ashes(s, o, b);
  for (let k = 0; k < 3; k++)
    coronaRing(s, o.x, o.z, b - 0.1 * k, { r: 5 + 4.5 * k, high: 13 - 3 * k, out: 6 }, o.seed + k * 37);
  dustWall(s, o.x, o.z, 5, 15, b, 54, 2.7, o.seed);
  plates(s, o.x, o.z, 9, b, 18, 3, o.seed + 9);
  camShake(0.2 * Math.exp(-b * 4));
};
