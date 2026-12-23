// Ten burning swords: they come down round their prey, go up again as he closes his fist, wheel overhead ever closer,
// and strike one after the other, faster and faster, until he comes down as the last of them.
import { BLADES } from '../data/calamity-sun.ts';
import { camShake } from '../render/camera.ts';
import { groundY } from '../world/heights.ts';
import type { Omen } from './arena.ts';
import type { Brood } from './brood.ts';
import { coronaRing, stirred, unit } from './crags.ts';
import { brokeAt, type OmenShow } from './show-kit.ts';
import { rainAt, rainSpot, ringOrder, ringSpot } from './sun-acts.ts';

type Way = readonly [number, number, number];
/** Seconds after they were called at which the fist closes and he himself strikes. */
const FIST = 1.25;
const HIS = FIST + 1.25;
const FALLS = 0.17;
const HIGH = 14;
/** Its first way down, and how it stands in the ground. */
function planted(s: Brood, o: Omen, i: number, a: number): void {
  const [x, z, turn] = ringSpot(i, o.x, o.z, o.yaw);
  const t = a - BLADES.first - BLADES.beat * ringOrder(i);
  if (t < -0.28) return;
  const high = 46 * unit(-t / 0.28) ** 0.8;
  const strain = unit((a - FIST + 0.3) / 0.3);
  const quiver = t > 0 ? 0.05 * Math.exp(-t * 6) * Math.sin(t * 70) + 0.025 * strain * Math.sin(a * 80 + i) : 0;
  const lean = 0.12 + quiver;
  const [sn, c] = [Math.sin(turn), Math.cos(turn)];
  const way: Way = [-sn * Math.sin(lean), -Math.cos(lean), -c * Math.sin(lean)];
  if (a < FIST) s.sunFire.sword([x, groundY(x, z) - 1.6 + high, z], way, turn, 1.15);
  if (t <= 0) return;
  stirred(s, x, z, t, 2, 5, i * 23);
  coronaRing(s, x, z, t, { r: 1.1, high: 6.5, out: 1.4 }, i * 23);
  camShake(0.035 * Math.exp(-t * 10));
}
/** Torn out of the ground, wheeling overhead, and down for good. `b`: seconds after the fist. */
function wheels(s: Brood, o: Omen, i: number, b: number): void {
  const [x0, z0, turn0] = ringSpot(i, o.x, o.z, o.yaw);
  const up = 1 - (1 - unit(b / 0.42)) ** 2.4;
  const turn = turn0 + 3.4 * unit(b / 1.1) ** 1.5;
  const r = BLADES.r - 4 * unit(b / 0.9);
  const [wx, wz] = [o.x + Math.sin(turn) * r, o.z + Math.cos(turn) * r];
  const [tx, tz] = rainSpot(i, o.x, o.z, o.yaw);
  const t = b - rainAt(i);
  const f = unit(1 + t / FALLS) ** 1.6;
  const [x, z] = [wx + (tx - wx) * f, wz + (tz - wz) * f];
  const y = groundY(x, z) - 1.6 + HIGH * up * (1 - f);
  // its point is on them as it wheels, and it falls straight
  const lean = -0.3 * up * (1 - f);
  const [sn, c] = [Math.sin(turn), Math.cos(turn)];
  const way: Way = [sn * Math.sin(lean), -Math.cos(lean), c * Math.sin(lean)];
  s.sunFire.sword([x, y, z], way, turn0 + b * 5 * (1 - f), 1.15);
  stirred(s, x0, z0, b, 2.2, 5, i * 29);
  if (t <= 0) return;
  stirred(s, tx, tz, t, 2.6, 5, i * 37);
  coronaRing(s, tx, tz, t, { r: 1.2, high: 10, out: 1.9 }, i * 37);
  camShake(0.055 * Math.exp(-t * 11));
}
/** His own blow sets off all ten where they stand, from the middle outwards. */
function bursts(s: Brood, o: Omen, b: number): void {
  for (let i = 0; i < BLADES.n; i++) {
    const [x, z, turn] = [...rainSpot(i, o.x, o.z, o.yaw), i * 1.7] as const;
    const t = b - 0.03 * i;
    coronaRing(s, x, z, t, { r: 1.4, high: 15 - 0.5 * i, out: 2.6 }, i * 41);
    const left = 1 - t / 0.14;
    const y = groundY(x, z) - 1.6;
    // each is hurled up as its fire goes off, and is gone
    if (left > 0)
      s.sunFire.sword(
        [x, y + Math.max(0, t) * 30, z],
        [Math.sin(turn) * 0.1, -0.995, Math.cos(turn) * 0.1],
        turn,
        1.15 * Math.min(1, left),
      );
  }
  s.hurl(o.x, o.z, 4, b, 18, 19, 1.4, o.seed + 60);
  camShake(0.16 * Math.exp(-b * 4));
}
export const bladesShow: OmenShow = (s, o, a) => {
  const cut = brokeAt(o, a);
  if (cut > 0 || a > HIS + 1.6) return;
  if (a > HIS) return bursts(s, o, a - HIS);
  for (let i = 0; i < BLADES.n; i++) {
    planted(s, o, i, a);
    if (a >= FIST) wheels(s, o, i, a - FIST);
  }
};
