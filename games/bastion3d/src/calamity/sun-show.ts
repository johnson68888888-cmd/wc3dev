// The eclipsed god's five moves on screen. His sword carries a sun: it throws crescents of its fire, drives it through
// the ground, calls down its own likenesses, and at last lets the sun out and cuts it in two.
import { BLADES, FLASH, PYRE, REAP, SUNFALL } from '../data/calamity-sun.ts';
import { dice } from '../fx/dice.ts';
import { camShake } from '../render/camera.ts';
import { groundY } from '../world/heights.ts';
import type { Omen } from './arena.ts';
import { type Brood, CLOD } from './brood.ts';
import { CORONA, coronaRing, from, stirred, unit } from './crags.ts';
import { brokeAt, dustWall, type OmenShow, plates, TAU } from './show-kit.ts';
import { flashTurn, ringOrder, ringSpot } from './sun-acts.ts';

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
/** Seconds after they were called at which the fist closes. */
const FIST = 1.25;
export const bladesShow: OmenShow = (s, o, a) => {
  const { first, beat, shuts, n } = BLADES;
  const cut = brokeAt(o, a);
  const gone = cut >= 0 ? cut : a - FIST - shuts;
  if (gone > 0.5) return;
  const u = unit((a - FIST) / shuts);
  for (let i = 0; i < n; i++) {
    const [x, z, turn] = ringSpot(i, o.x, o.z, o.yaw);
    const [sn, c] = [Math.sin(turn), Math.cos(turn)];
    const lands = first + beat * ringOrder(i);
    const t = a - lands;
    const y = groundY(x, z);
    if (t < -0.28) continue;
    const high = 46 * unit(-t / 0.28) ** 0.8;
    const quiver = t > 0 ? 0.05 * Math.exp(-t * 6) * Math.sin(t * 70) : 0;
    // drawn back before they strike, then through the middle
    const back = unit((a - FIST + 0.4) / 0.4) ** 2 * (1 - u);
    const lean = 0.12 + quiver - 0.35 * back + 1.15 * u ** 2;
    const at = 1 - 0.93 * u ** 2;
    const tip: Way = [
      o.x + sn * BLADES.r * at,
      y - 1.6 + high + 2.4 * u + (gone > 0 ? -9 * gone : 0),
      o.z + c * BLADES.r * at,
    ];
    s.sunFire.sword(tip, [-sn * Math.sin(lean), -Math.cos(lean), -c * Math.sin(lean)], turn, 1.15);
    if (t > 0) stirred(s, x, z, t, 2, 5, i * 23);
    coronaRing(s, x, z, t, { r: 1.1, high: 6.5, out: 1.4 }, i * 23);
    if (t > 0) camShake(0.035 * Math.exp(-t * 10));
  }
};
/** What is left of it runs out over the ground on both sides. */
function flood(s: Brood, o: Omen, b: number): void {
  if (b <= 0) return;
  for (let k = 0; k < 6; k++) {
    const side = k % 2 ? 1 : -1;
    const [x, z] = from(o, SUNFALL.ahead + ((k >> 1) - 1) * 8, side * 8.6);
    const j = o.seed + k * 41;
    coronaRing(s, x, z, b - 0.03 * (k >> 1), { r: 4.6, high: 15, out: 4 }, j);
    coronaRing(s, x, z, b - SUNFALL.flood.wait, { r: 6.2, high: 8, out: 3 }, j + 7);
    dustWall(s, x, z, 2, 10, b, 20, 2.8, j);
    plates(s, x, z, 5.5, b, 9, 3.2, j);
    s.hurl(x, z, 3, b, 12, 19, 1.9, j);
  }
  // glowing lumps of it rain down round about
  for (let i = 0; i < 110; i++) {
    const side = i % 2 ? 1 : -1;
    const turn = dice(i, 1) * TAU;
    const v = 6 + 15 * dice(i, 2);
    const lift = 11 + 17 * dice(i, 3);
    const [cx, cz] = from(o, SUNFALL.ahead + (dice(i, 4) - 0.5) * 14, side * 8);
    const [x, z] = [cx + Math.sin(turn) * v * b, cz + Math.cos(turn) * v * b];
    const y = 3 + lift * b - 11 * b * b;
    if (y < 0 || b > 2.4) continue;
    s.corona.gob(
      x,
      groundY(x, z) + y,
      z,
      Math.sin(turn) * v,
      lift - 22 * b,
      Math.cos(turn) * v,
      (0.35 + 0.85 * dice(i, 5) ** 2) * unit((2.4 - b) * 1.5),
      0.62,
    );
  }
  if (b < 0.25) s.air.glow(...middle(o, 5), 15, CORONA, 1 - b / 0.25);
  camShake(0.26 * Math.exp(-b * 3.6));
}
const middle = (o: Omen, high: number): [number, number, number] => {
  const [x, z] = from(o, SUNFALL.ahead, 0);
  return [x, groundY(x, z) + high, z];
};
/** Seconds after it left the sword at which he cuts it. */
const CUTS = 1.4;
function cutSun(s: Brood, o: Omen, b: number): void {
  const { high, r, parts, slam } = SUNFALL;
  const slow = unit(b / parts);
  const f = unit((b - parts) / (slam - parts)) ** 2;
  const sunk = b - slam;
  if (sunk > 0.7) return;
  const [x, y, z] = middle(o, high);
  const apart = 5 * (1 - (1 - slow) ** 3) + 4.2 * f;
  const crushed = sunk > 0 ? unit(sunk / 0.45) ** 0.7 : 0;
  const now = y - (high - r * 0.42) * f - (sunk > 0 ? 8.5 * unit(sunk / 0.7) ** 1.3 : 0);
  s.sun.split(x, now, z, r, o.yaw, 1.05 - 0.85 * crushed, apart, 0.3 * slow + 0.85 * f, 0.72 * crushed);
  // threads of fire hold between the halves, and tear
  if (b < slam)
    for (let i = 0; i < 46; i++) {
      const [d, h] = [(dice(i, 1) - 0.5) * 1.5 * r, (dice(i, 2) - 0.5) * 1.4 * r];
      const t = (b * (1.2 + dice(i, 3)) + dice(i, 4)) % 1;
      const [px, pz] = from(o, SUNFALL.ahead + d, (dice(i, 5) - 0.5) * 2 * apart);
      s.corona.gob(px, now + h - 14 * t * t, pz, 0, -28 * t - 4, 0, 1.2 * (1 - t) * unit(b * 6), 1);
    }
}
/** The stroke itself: one line of light from the sky into the ground ahead of him. */
function stroke(s: Brood, o: Omen, b: number): void {
  if (b <= 0 || b > 0.7) return;
  const left = unit(1 - b / 0.55);
  const [x, y, z] = middle(o, 0);
  const wide = SUNFALL.high + SUNFALL.r;
  // a crescent that stands upright on the line
  s.sunFire.slash(
    [x + Math.sin(o.yaw) * 9, y + 14, z + Math.cos(o.yaw) * 9],
    o.yaw,
    Math.PI / 2,
    wide * 0.7,
    17,
    left,
    1.5,
    3,
  );
  const [nx, nz] = from(o, SUNFALL.from, 0);
  const [fx, fz] = from(o, SUNFALL.from + (SUNFALL.to - SUNFALL.from) * unit(b / 0.08), 0);
  s.air.beam([nx, groundY(nx, nz) + 0.2, nz], [fx, groundY(fx, fz) + 0.2, fz], 1.5 * left, CORONA, 3, 0.12);
}
export const sunfallShow: OmenShow = (s, o, a) => {
  const cut = brokeAt(o, a);
  const b = a - CUTS;
  const { high, r } = SUNFALL;
  if (cut >= 0) {
    // it goes out where it is
    if (cut < 0.4 && b < SUNFALL.slam)
      s.sun.show(...middle(o, high), r * unit((a - cut) / 1.1) * (1 - cut / 0.4), o.yaw, 1);
    return;
  }
  if (b <= 0) {
    const up = 1 - (1 - unit(a / 0.75)) ** 2.4;
    const [hx, hz] = from(o, 2, 0);
    const to = middle(o, high);
    const p: Way = [hx + (to[0] - hx) * up, o.y + 27 + (to[1] - o.y - 27) * up, hz + (to[2] - hz) * up];
    const grown = r * (0.12 + 0.88 * unit(a / 1.15) ** 1.4);
    s.sun.show(...p, grown * (1 + 0.012 * Math.sin(a * 31)), o.yaw, 0.95 + 0.25 * unit(b / 0.3 + 1));
    gathered(s, p, a, grown);
    camShake(0.02 + 0.03 * unit(a / CUTS));
    return;
  }
  stroke(s, o, b);
  cutSun(s, o, b);
  camShake(0.13 * Math.exp(-b * 7) + (b < SUNFALL.slam ? 0.02 : 0));
  flood(s, o, b - SUNFALL.slam);
};
/** Fire winds in from all round to a sun of radius `r` that is growing at `p`. */
export function gathered(s: Brood, p: Way, a: number, r: number): void {
  for (let i = 0; i < 90; i++) {
    const u = (a * (1.1 + 0.5 * dice(i, 1)) + dice(i, 2)) % 1;
    const far = r + (7 + 11 * dice(i, 3)) * (1 - u) ** 1.7;
    const turn = dice(i, 4) * TAU + 2.4 * u * u;
    const up = (dice(i, 5) - 0.5) * 2.4 * (1 - 0.6 * u);
    const [flat, y] = [Math.cos(up) * far, p[1] + Math.sin(up) * far];
    const [sn, c] = [Math.sin(turn), Math.cos(turn)];
    const [x, z] = [p[0] + sn * flat, p[2] + c * flat];
    if (y < groundY(x, z) + 0.5) continue;
    const v = 6 + 26 * u;
    const size = 0.62 * (0.3 + 0.7 * dice(i, 6)) * unit(u * 5) * unit((1 - u) * 8) * unit(a * 4);
    s.corona.gob(x, y, z, (c * 0.8 - sn) * v, -Math.sin(up) * v, (-sn * 0.8 - c) * v, size, 0.95);
  }
}
