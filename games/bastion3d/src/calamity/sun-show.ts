// The eclipsed god's lesser moves on screen: his molten sword throws crescents of its fire, hangs its cuts in the air
// and drives fire through the ground.
import { FLASH, PYRE, REAP } from '../data/calamity-sun.ts';
import { dice } from '../fx/dice.ts';
import { camShake } from '../render/camera.ts';
import { groundY } from '../world/heights.ts';
import type { Omen } from './arena.ts';
import { type Brood, CLOD } from './brood.ts';
import { CORONA, coronaRing, from, stirred, unit } from './crags.ts';
import { brokeAt, dustWall, type OmenShow, plates } from './show-kit.ts';
import { flashTurn } from './sun-acts.ts';

type Way = readonly [number, number, number];
/** Two crossing walls of fire along what the crescent cut, near to far. */
export const reapShow: OmenShow = (s, o, a) => {
  if (a > 2) return;
  const back = o.path[0] === 1;
  const u = a / REAP.over;
  const wide = (6.5 + 3.4 * unit(u)) * o.size;
  const left = unit(1 - (u - 0.85) / 0.45);
  if (left > 0) {
    const d = REAP.from + 1 + (REAP.to - REAP.from) * u;
    const [x, z] = from(o, d, 0);
    const p: Way = [x, groundY(x, z) + 2.6 * o.size, z];
    const tilt = (back ? -1 : 1) * 0.34;
    s.sunFire.slash(p, o.yaw, tilt, wide, wide * 1.25, left, 1.15, o.seed);
    // two thinner ones ride above it
    for (const k of [1, 2]) {
      const [bx, bz] = from(o, d - 2.6 * k, 0);
      const q: Way = [bx, p[1] + 1.9 * k, bz];
      s.sunFire.slash(q, o.yaw, tilt * (1 + 0.5 * k), wide * (1 - 0.2 * k), wide * 0.6, left, 0.8, o.seed + k);
    }
    for (let i = 0; i < 7; i++) {
      const [px, pz] = from(o, d - 2 - 4 * dice(i, 1), (i / 6 - 0.5) * 1.6 * wide);
      if (u < 1) s.dust(px, groundY(px, pz) + 0.6, pz, 1.7, i + o.seed, 0.2 + 0.4 * dice(i, 2), CLOD);
    }
  }
  camShake(0.05 * o.size * Math.exp(-a * 9));
  const b = a - REAP.burns.wait;
  for (let k = 0; k < 4; k++) {
    const d = 7.5 + 5.2 * k;
    const [x, z] = from(o, d, (back ? 1 : -1) * (k - 1.5) * 1.5);
    const long = 3.6 * o.size;
    coronaRing(s, x, z, b - 0.05 * k, { r: long, long: 0.5, yaw: o.yaw, high: 4.6 + 0.7 * k, out: 0.7 }, o.seed + k);
  }
  if (b > 0) camShake(0.06 * Math.exp(-b * 8));
};
/** Cut `i` as it hangs in the air, `t` seconds after it was made; `end`: seconds until all of them burst. */
function hung(s: Brood, o: Omen, i: number, t: number, end: number): void {
  if (t <= 0 || end <= 0) return;
  const turn = o.yaw + flashTurn(i);
  const drawn = unit(t / 0.07);
  const long = o.size * 1.75;
  const strain = unit(1 - end / 0.3);
  const high = 3 + 7 * dice(i, 3);
  const heat = 0.75 + 1.1 * Math.exp(-t * 9) + 0.7 * strain;
  const thin = 1 + 1.3 * Math.exp(-t * 14) + 1.2 * strain;
  const p: Way = [
    o.x + Math.cos(turn) * thin * 0.5,
    o.y + high + 0.08 * strain * Math.sin(t * 90),
    o.z - Math.sin(turn) * thin * 0.5,
  ];
  const tilt = (dice(i, 4) - 0.5) * 1.5;
  s.sunFire.slash(p, turn + Math.PI / 2, tilt, long * drawn, thin * 3, 1, heat, i * 5);
}
export const flashShow: OmenShow = (s, o, a) => {
  const cut = brokeAt(o, a);
  const end = cut >= 0 ? 0 : 1.3 - a;
  if (a < 1.4) for (let i = 0; i < FLASH.cuts; i++) hung(s, o, i, a - FLASH.first - FLASH.beat * i, end);
  // where he stood the air shuts with a clap
  const [x, z] = o.path;
  dustWall(s, x, z, 1, 8, a, 22, 1.7, o.seed);
  coronaRing(s, x, z, a, { r: 1.6, high: 8, out: 1.2 }, o.seed);
  const n = Math.floor((a - FLASH.first) / FLASH.beat);
  if (n >= 0 && n < FLASH.cuts) camShake(0.05);
};
/** Everything inside goes up at once. */
export const sunburstShow: OmenShow = (s, o, a) => {
  if (a > 2.4) return;
  coronaRing(s, o.x, o.z, a, { r: 2.2, high: 19, out: 3 }, o.seed);
  coronaRing(s, o.x, o.z, a - 0.05, { r: o.size * 0.6, high: 11, out: 4 }, o.seed + 31);
  dustWall(s, o.x, o.z, 3, o.size, a, 44, 2.4, o.seed);
  plates(s, o.x, o.z, o.size * 0.75, a, 16, 2.8, o.seed);
  s.hurl(o.x, o.z, 3, a, 26, 17, 1.6, o.seed);
  if (a < 0.22) s.air.glow(o.x, o.y + 4, o.z, 8, CORONA, 1.1 * (1 - a / 0.22));
  camShake(0.17 * Math.exp(-a * 5));
};
/** Leap `i` of a lane, `t` seconds after it began, and what its landing throws up. */
function leap(s: Brood, o: Omen, turn: number, i: number, t: number, j: number): void {
  const { from: near, hop, hops, beat } = PYRE;
  const [x, z] = from(o, near + hop * i, 0, turn);
  const head = t / beat;
  const y = groundY(x, z) - 0.4;
  s.sunFire.leap([x, y, z], o.yaw + turn, hop, 5.5 + 2.6 * i, Math.min(1, head), (head - 1.15) / 1.7, 1.1, j);
  const b = t - beat;
  const [px, pz] = from(o, near + hop * (i + 1), 0, turn);
  const last = i === hops - 1;
  coronaRing(s, px, pz, b, last ? { r: 2.3, high: 14, out: 2.6 } : { r: 1.3, high: 5.5, out: 1.6 }, j);
  stirred(s, px, pz, b, last ? 2.6 : 1.7, last ? 7 : 3, j);
  if (b > 0) camShake((last ? 0.05 : 0.02) * Math.exp(-b * 9));
}
export const pyreShow: OmenShow = (s, o, a) => {
  if (a > 2.6) return;
  const cut = brokeAt(o, a);
  const { turns, from: near, hops, beat } = PYRE;
  const [hx, hz] = from(o, near, 0);
  coronaRing(s, hx, hz, a, { r: 1.6, high: 9, out: 2 }, o.seed);
  plates(s, hx, hz, 2.4, a, 8, 2.2, o.seed);
  camShake(0.09 * Math.exp(-a * 6));
  const made = cut >= 0 ? a - cut : a;
  for (const [k, turn] of turns.entries())
    for (let i = 0; i < hops && beat * i < made; i++) leap(s, o, turn, i, a - beat * i, o.seed + k * 29 + i * 7);
};
