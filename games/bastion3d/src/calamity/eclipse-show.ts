// The fallen emperor's lesser moves on screen: black glass breaks out of the ground in the wake of his sword, the
// blades of his wings fly out and home again.
import { CLEAVE, NIGHT_RIFT, QUILLS, STAR_STEP } from '../data/calamity-eclipse.ts';
import { dice } from '../fx/dice.ts';
import { camShake } from '../render/camera.ts';
import { groundY } from '../world/heights.ts';
import type { Omen } from './arena.ts';
import { type Brood, CLOD } from './brood.ts';
import { crag, from, NIGHT_COLD, NIGHT_VIOLET, scatter, stirred, unit } from './crags.ts';
import { quillLane } from './eclipse-acts.ts';
import { brokeAt, dustWall, type OmenShow, plates, spent, TAU } from './show-kit.ts';

function sweptDust(s: Brood, o: Omen, a: number, far: number): void {
  const { fan } = CLEAVE;
  for (let i = 0; i < 26; i++) {
    const turn = o.yaw - fan + (i / 25) * 2 * fan;
    const r = 5 + (far - 6) * dice(i, 1) + spent(a * 6) * 2.5;
    const [x, z] = [o.x + Math.sin(turn) * r, o.z + Math.cos(turn) * r];
    s.dust(x, groundY(x, z) + 0.4 + a, z, 1.2 + a * 2.4, i, 0.1 + a * 0.9, CLOD);
  }
}
/** A fan of black fangs runs out from under the cut and bursts. */
export const cleftShow: OmenShow = (s, o, a) => {
  if (a > 3.6) return;
  const { fan, breaks } = CLEAVE;
  const far = CLEAVE.reach;
  const n = 44;
  for (let i = 0; i < n; i++) {
    const j = o.seed + i * 3;
    const u = Math.sqrt((i + dice(j, 1)) / n);
    const turn = o.yaw + (dice(j, 2) * 2 - 1) * fan;
    const r = 4.5 + (far - 5) * u;
    const [x, z] = [o.x + Math.sin(turn) * r, o.z + Math.cos(turn) * r];
    const long = 1.4 + 3.1 * u * (0.5 + 0.5 * dice(j, 3));
    const stands = breaks + 0.05 * dice(j, 5) - 0.009 * r;
    crag(s, x, z, a - 0.009 * r, { turn, lean: 0.5 + 0.35 * dice(j, 4), long, stands, pieces: 4, fling: 10 }, j);
  }
  camShake(0.05 * Math.exp(-a * 9) + (a > breaks ? 0.035 * Math.exp(-(a - breaks) * 8) : 0));
  if (a < 0.9) sweptDust(s, o, a, far);
};
/** What his full stone adds: one tall fin of glass that races ahead through the ground. */
export const sliverShow: OmenShow = (s, o, a) => {
  if (a > 3.4) return;
  const n = 13;
  for (let k = 0; k < n; k++) {
    const d = 5 + ((o.size - 5) * (k + 0.5)) / n;
    const [x, z] = from(o, d, (dice(k, 1) - 0.5) * 0.7);
    const long = 4.5 + 3.6 * Math.sin((k / (n - 1)) * Math.PI * 0.85 + 0.3);
    const b = a - 0.016 * k;
    crag(s, x, z, b, { turn: o.yaw, lean: 0.42, long, slim: 0.62, stands: 0.34, pieces: 5, fling: 9 }, o.seed + k);
    if (k % 2) stirred(s, x, z, b, 1.4, 2, k * 13);
  }
  const u = unit(a / 0.22);
  if (a > 0.5) return;
  const [nx, nz] = from(o, 4, 0);
  const [fx, fz] = from(o, 4 + (o.size - 4) * u, 0);
  s.air.beam([nx, groundY(nx, nz) + 0.2, nz], [fx, groundY(fx, fz) + 0.2, fz], 0.8, NIGHT_COLD, o.seed, a / 0.5);
};
/** Crag `k` of the row behind his point. */
function tooth(s: Brood, o: Omen, k: number, a: number, cut: number): void {
  const { mirrors, over, stand, from: near, to } = NIGHT_RIFT;
  const n = mirrors * 2;
  const t = a - (over * k) / n;
  if (t <= 0) return;
  const j = o.seed + k * 7;
  const d = near + ((to - near) * (k + 0.5)) / n;
  const side = k % 2 ? 1 : -1;
  const [x, z] = from(o, d, side * (0.35 + 0.75 * dice(j, 1)));
  const lands = over + stand + 0.012 * k;
  const stands = (cut >= 0 ? Math.min(lands, a - cut) : lands) - (over * k) / n;
  const turn = o.yaw + side * (0.5 + 0.9 * dice(j, 2));
  const big = k % 3 === 0;
  const long = (big ? 7.4 : 4.6) + 2.4 * dice(j, 3);
  const kind = big ? 'crag' : 'spire';
  const slim = big ? 0.62 : 0.95;
  crag(s, x, z, t, { kind, turn, lean: 0.16 + 0.3 * dice(j, 4), long, slim, stands, pieces: 8, fling: 11 }, j);
  stirred(s, x, z, t, 1.7, 2, k * 17);
}
export const riftShow: OmenShow = (s, o, a) => {
  if (a > 5) return;
  const cut = brokeAt(o, a);
  for (let k = 0; k < NIGHT_RIFT.mirrors * 2; k++) tooth(s, o, k, a, cut);
  const { over, stand, from: near, to } = NIGHT_RIFT;
  if (a < 1.3 && cut < 0) {
    const [x, z] = from(o, near - 1, 0);
    const [fx, fz] = from(o, near + (to - near) * unit(a / over), 0);
    const foot = [x, groundY(x, z) + 0.12, z];
    s.air.beam(foot, [fx, groundY(fx, fz) + 0.12, fz], 0.9, NIGHT_VIOLET, o.seed, 0.1 + (a / 1.3) * 0.9);
  }
  camShake(0.05 * Math.exp(-a * 6) + (a > over + stand ? 0.06 * Math.exp(-(a - over - stand) * 5) : 0));
};
/** Seconds after the first throw at which pair `v` throws, and at which all of them are called home. */
const throwsAt = (v: number): number => Math.min(v, 2) * 0.12;
const HOME = 1.26;
interface Flight {
  from: readonly [number, number, number];
  to: readonly [number, number, number];
  far: number;
}
/** The way of blade `i` of pair `v`, from his wing to where its point goes in. */
function flightOf(o: Omen, v: number, i: number, high: number): Flight {
  const { turn, far } = quillLane(v, i);
  const [wx, wz] = from(o, -1.4, (i % 2 ? -1 : 1) * (4.5 + 1.2 * (i >> 1)));
  const [x, z] = from(o, far, 0, turn);
  const [dx, dy, dz] = [x - wx, groundY(x, z) - high, z - wz];
  const d = Math.hypot(dx, dy, dz);
  return { from: [wx, high, wz], to: [dx / d, dy / d, dz / d], far: d };
}
function quill(s: Brood, o: Omen, v: number, i: number, a: number, cut: number): void {
  const t = a - throwsAt(v);
  const back = cut >= 0 ? 0 : unit((a - HOME - 0.02 * v) / 0.26) ** 1.6;
  if (t <= 0 || back >= 1) return;
  const { from: wing, to, far } = flightOf(o, v, i, o.y + 15.5 - 2.3 * v);
  const at = (d: number) => [wing[0] + to[0] * d, wing[1] + to[1] * d, wing[2] + to[2] * d] as const;
  const end = at(far);
  if (cut >= 0) {
    scatter(s, end, cut, { n: 3, speed: 4, size: 1.6 }, i + v * 9);
    return;
  }
  const u = unit(t / QUILLS.flight);
  const hit = t - QUILLS.flight;
  const flies = u < 1 || back > 0;
  const long = 4.3 - 0.25 * v;
  // its point goes in and it stays in the slant it came with
  const p = at(far * u * (1 - back) - long * 0.25);
  const heat = 0.5 + (flies ? 2 : 1.5 * Math.exp(-hit * 4));
  s.glass.put('shard', p, to, i, long * (flies ? 1.3 : 1), long * 0.55, heat, 0);
  if (hit > 0 && hit < 0.9) stirred(s, end[0], end[2], hit, 1.3, 2, o.seed + v * 50 + i * 5);
}
export const quillsShow: OmenShow = (s, o, a) => {
  if (a > 4.5) return;
  const cut = brokeAt(o, a);
  for (let v = 0; v < o.size; v++) for (let i = 0; i < QUILLS.each * 2; i++) quill(s, o, v, i, a, cut);
  for (let v = 0; v < 3; v++) {
    const hit = a - throwsAt(v) - QUILLS.flight;
    if (hit > 0) camShake(0.035 * Math.exp(-hit * 9));
  }
};
/** He is gone: the ground he left stands up after him and falls to pieces. */
export const leapShow: OmenShow = (s, o, a) => {
  if (a > 3.6) return;
  for (let i = 0; i < 15; i++) {
    const j = o.seed + i * 3;
    const turn = ((i + 0.6 * dice(j, 1)) / 15) * TAU;
    const r = 1.4 + 2.6 * dice(j, 2);
    const long = 3.4 + 5.4 * dice(j, 3) ** 1.4;
    const [x, z] = [o.x + Math.sin(turn) * r, o.z + Math.cos(turn) * r];
    const lean = 0.1 + 0.12 * r;
    crag(s, x, z, a - 0.02 * r, { turn, lean, long, slim: 0.8, stands: 0.42 + 0.2 * dice(j, 4), fling: 9 }, j);
  }
  dustWall(s, o.x, o.z, 1.5, 9, a, 26, 1.7, o.seed);
  plates(s, o.x, o.z, 3.4, a, 8, 2, o.seed);
  camShake(0.07 * Math.exp(-a * 7));
};
function crown(s: Brood, o: Omen, a: number): void {
  for (let i = 0; i < 34; i++) {
    const j = o.seed + i * 3;
    const outer = i < 16;
    const [n, near, wide, low, more] = outer ? [16, 0.92, 0.2, 4.4, 3.6] : [18, 0.35, 0.45, 1.8, 2];
    const turn = ((i + 0.7 * dice(j, 1)) / n) * TAU;
    const far = STAR_STEP.r * (near + wide * dice(j, 2));
    const big = outer && i % 4 === 0;
    const c = { turn, lean: 0.35 + 0.4 * dice(j, 3), long: low + more * dice(j, 4), stands: 1 + 0.35 * dice(j, 6) };
    const [x, z] = [o.x + Math.sin(turn) * far, o.z + Math.cos(turn) * far];
    const kind = big ? 'crag' : 'spire';
    crag(s, x, z, a - 0.02 - 0.012 * far, { ...c, kind, slim: big ? 0.65 : 1, fling: 8 }, j);
  }
}
/** Where his point goes in a black crown breaks out of the ground, highest at its rim. */
export const craterShow: OmenShow = (s, o, a) => {
  if (a > 4.4) return;
  const { r } = STAR_STEP;
  crown(s, o, a);
  plates(s, o.x, o.z, r * 1.2, a, 16, 2.9, o.seed + 5);
  s.hurl(o.x, o.z, r * 0.5, a, 26, 15, 1.5, o.seed);
  scatter(s, [o.x, o.y + 1, o.z], a, { n: 40, speed: 17, size: 1.7, up: 0.9, heat: 3 }, o.seed + 9);
  dustWall(s, o.x, o.z, r * 0.7, 11, a, 46, 2.4, o.seed);
  if (a < 0.25) s.air.glow(o.x, o.y + 1.5, o.z, 5, NIGHT_COLD, 0.6 * (1 - a / 0.25));
  camShake(0.13 * Math.exp(-a * 5));
};
