// The light the first form carries through his moves: fist, wings, breath, the three rings of the cannon, the shell.
import { CANNON } from '../data/sky-boss.ts';
import { dice } from '../fx/dice.ts';
import { camShake } from '../render/camera.ts';
import { groundY } from '../world/heights.ts';
import { type Aura, CORE_AT, gather, HANDS, lightTrail, MAW, on, out, shaft, TIPS, way } from './aura-kit.ts';
import { hoop } from './boss-show.ts';
import { gunRing } from './dragon-show.ts';
import type { Emperor } from './emperor.ts';
import type { Body } from './fighter-view.ts';
import type { Tempest } from './storm.ts';
import { BLUE, type Place3, STARLIGHT } from './tones.ts';
import { crawl, PALE, voltArc } from './volt.ts';

const hammer =
  (hand: 0 | 1): Aura =>
  (s, f, b) => {
    const p = on(b, HANDS[hand]);
    if (f.t < 0.84) gather(s, p, 4, way(f.t, 0.1, 0.8), 14, 0.9);
    lightTrail(s, b, 'fist', p, 1.5, f.t > 0.6 && f.t < 1.05 ? 1 : 0);
  };
const clap: Aura = (s, f, b) => {
  const u = way(f.t, 0.2, 1.05);
  for (const [k, a] of TIPS.J2.entries()) {
    const p = on(b, a);
    if (f.t < 1.1) s.glow(...p, 1 + 2.4 * u, BLUE, 0.9 * u);
    lightTrail(s, b, `tip${k}`, p, 2.6, f.t > 0.85 && f.t < 1.4 ? 1 : 0, 0.2);
  }
  if (f.t > 1.1) return;
  // the air goes back with the wings
  for (let i = 0; i < 16; i++) {
    const v = (f.t * 1.7 + dice(i, 1)) % 1;
    const side = (dice(i, 2) - 0.5) * 11;
    const [x, , z] = out(f, [f.x + Math.cos(f.yaw) * side, 0, f.z - Math.sin(f.yaw) * side], 7 - 11 * v);
    s.dust(x, groundY(x, z) + 0.5 + 2.4 * v, z, 1.1 + 1.2 * v, i, 0.25 + 0.6 * v);
  }
};
const breath: Aura = (s, f, b) => {
  const p = on(b, MAW.J2);
  const [from, to] = [1.1, 2.55];
  if (f.t < from) gather(s, p, 7, way(f.t, 0.2, 1.05), 26, 1.1);
  if (f.t < from || f.t > to + 0.2) return;
  const yaw = f.yaw + 0.98 - 1.96 * way(f.t, from, 2.5);
  const q = out(f, [f.x, 0, f.z], 13, yaw);
  q[1] = groundY(q[0], q[2]) + 0.2;
  shaft(s, p, q, 3, f.t < to ? 1 : 1 - way(f.t, to, to + 0.2));
  if (f.t < to) s.fire.field.ring(q[0], q[2], 0, 1.7, 1, 0, 0.5);
  for (let i = 0; i < 6; i++) {
    const turn = yaw + (i - 2.5) * 0.5;
    s.jet(
      ...q,
      Math.sin(turn) * 0.8,
      0.6,
      Math.cos(turn) * 0.8,
      2.4 + 1.8 * dice(i, Math.floor(s.time * 20)),
      1.3,
      i % 3 ? BLUE : STARLIGHT,
      i,
    );
  }
  camShake(0.02);
};
/** When each ring of the barrel locks, and how far before him it stands. */
const RINGS = [
  [0.9, 2.2],
  [1.35, 4.1],
  [1.8, 6.4],
] as const;
function barrel(s: Tempest, f: Emperor, b: Body, p: Place3, done: number): void {
  const { at } = CANNON;
  for (const [k, [from, d]] of RINGS.entries()) {
    const born = way(f.t, from, from + 0.28);
    if (born <= 0) continue;
    const c = out(f, p, d);
    const kick = f.t > at ? 0.35 + 0.12 * Math.sin(s.time * 40 + k) : 0;
    const r = (2.5 - k * 0.45) * (2.4 - 1.4 * born ** 3) + kick;
    const light = born * (1 - done);
    // it comes in wide, spins down, and locks with a jolt
    const spin = 9 * (1 - born) ** 2 + (f.t > at ? s.time * 6 : 0);
    gunRing(
      s,
      c,
      [Math.sin(f.yaw), 0, Math.cos(f.yaw)],
      r * 1.35 * (1 - done ** 2),
      spin * (k % 2 ? -1 : 1),
      0.5 + light,
    );
    hoop(c, f.yaw, r * 0.6, 0.12, [1.1, 1.5, 2.2], light, -s.time * 5, 5);
    if (f.t < from + 0.4) s.glow(...c, 4 * born, BLUE, 0.9 * (1 - way(f.t, from + 0.2, from + 0.4)));
    const rim = f.yaw + Math.PI / 2;
    voltArc(on(b, TIPS.J2[k % 2]), out(f, c, k % 2 ? r : -r, rim), s.time, k * 9, 0.7, light * 0.8, PALE);
  }
}
const cannon: Aura = (s, f, b) => {
  const p = on(b, CORE_AT.J2);
  const { at, lasts, long } = CANNON;
  const done = way(f.t, at + lasts, at + lasts + 0.35);
  if (f.t < at) gather(s, p, 11, way(f.t, 0.5, at - 0.1), 40, 1.5);
  if (done >= 1) return;
  barrel(s, f, b, p, done);
  if (f.t < at) {
    camShake(0.018 * way(f.t, 1, at));
    return;
  }
  const tip = out(f, p, long * way(f.t, at, at + 0.2));
  tip[1] = groundY(tip[0], tip[2]) + 1.4;
  shaft(s, p, tip, 7.5 * (f.t < at + 0.12 ? 1.5 : 1), 1 - done);
  camShake(0.05 * (1 - done));
};
const asleep: Aura = (s, _f, b) => s.glow(...on(b, CORE_AT.J2), 1.6, BLUE, 0.22 + 0.12 * Math.sin(s.time * 1.3));
const wake: Aura = (s, f, b) => {
  const p = on(b, CORE_AT.J2);
  if (f.t < 3.1) gather(s, p, 8, way(f.t, 0.3, 3), 26, 1.1);
  if (f.t > 2.2) for (const [k, a] of TIPS.J2.entries()) lightTrail(s, b, `tip${k}`, on(b, a), 1.4, f.t < 3.7 ? 1 : 0);
};
/** The shell closes round the heart until its seams cannot hold the light. */
const ascend: Aura = (s, f, b) => {
  const p = on(b, CORE_AT.J2);
  const u = way(f.t, 0.3, 2.6);
  gather(s, p, 15 - 5 * u, u, 54, 1.4 + u);
  crawl(p[0], p[1], p[2], 2.4 + 1.4 * u, s.time, 21, Math.round(14 * u), u, PALE);
  for (let k = 0; k < 2; k++) {
    const v = (f.t * (0.6 + u) + k / 2) % 1;
    s.ring(f.x, groundY(f.x, f.z), f.z, 11 * (1 - v) + 1.5, BLUE, k, 0.8 - 0.55 * u * v);
  }
  camShake(0.03 * u);
};
export const FIRST_AURAS: Record<string, Aura> = {
  Attack: hammer(0),
  AttackL: hammer(1),
  Clap: clap,
  Breath: breath,
  Cannon: cannon,
  Sleep: asleep,
  Wake: wake,
  Ascend: ascend,
};
