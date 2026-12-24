// Three beats of the heart and an echo: the ground jumps, a lane tears open, the shell ploughs it to its end with the
// earth standing up on both sides, and the blast runs all the way back to his feet.
import { HEARTBEATS } from '../data/calamity-engine.ts';
import { dice } from '../fx/dice.ts';
import { camShake } from '../render/camera.ts';
import { crustPlate } from '../sky/slab.ts';
import type { Omen } from './arena.ts';
import type { Point } from './blood-solids.ts';
import { type Brood, CLOD } from './brood.ts';
import { coronaRing, from, unit } from './crags.ts';
import { sparksOf, steam } from './engine-show.ts';
import { HOT } from './engine-view.ts';
import { floorY } from './lens.ts';
import { brokeAt, dustWall, type OmenShow, spent, TAU } from './show-kit.ts';

const { from: NEAR, to: FAR, half: HALF, flight: FLIGHT } = HEARTBEATS;
/** Seconds from the shot until the blast begins to come back. */
const ECHO = 0.6;
/** Stones all round leap as high as the beat is strong. */
function leap(s: Brood, o: Omen, a: number, high: number): void {
  const [mx, mz] = from(o, 9, 0);
  for (let i = 0; i < 70; i++) {
    const j = o.seed + i * 3;
    const [turn, r] = [dice(j, 1) * TAU, HEARTBEATS.r * Math.sqrt(dice(j, 2))];
    // the beat goes outwards
    const b = a - r * 0.011;
    const lift = high * (0.4 + 0.8 * dice(j, 3));
    if (b <= 0 || b > lift / 9) continue;
    const [x, z] = [mx + Math.sin(turn) * r, mz + Math.cos(turn) * r];
    const size = 0.3 + 1.05 * dice(j, 4) ** 2;
    const y = floorY(x, z) + lift * b - 9 * b * b;
    s.air.fire.rock.push(x, y, z, size, size, size, i, b * 5, i + b * 4, 0);
    if (i % 3 === 0) s.dust(x, floorY(x, z) + 0.4, z, 0.8 + b, j, 0.1 + b * 0.8, CLOD);
  }
}
export const throbShow: OmenShow = (s, o, a) => {
  camShake(0.075 * Math.exp(-a * 8));
  leap(s, o, a, 9);
  dustWall(s, o.x, o.z, 3, HEARTBEATS.r, a, 34, 1.1, o.seed);
};
/** The second beat: cracks run down both sides of the lane, glow, and tremble until the shot. */
export const laneShow: OmenShow = (s, o, now) => {
  const cut = brokeAt(o, now);
  const shot = 0.72;
  const over = cut >= 0 ? cut : now - shot;
  camShake(0.085 * Math.exp(-now * 8) + (over < 0 ? 0.012 * unit(now * 2) : 0));
  leap(s, o, now, 11);
  if (over > 0.15) return;
  const n = 19;
  const calm = unit(1 - (now - 0.42) / 0.28);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const b = now - 0.3 * u;
    if (b <= 0) continue;
    const j = o.seed + i * 5;
    for (const side of [-1, 1]) {
      const shiver = 0.09 * calm * Math.sin(now * 47 + i * side);
      const [x, z] = from(o, NEAR + (FAR - NEAR) * u, side * (HALF + shiver));
      crustPlate(s.air, x, z, Math.PI / 2 - o.yaw - (side * Math.PI) / 2, b, 2, j + side, 1.1, 1.5);
      if (now < 0.8) s.air.fire.field.ring(x, z, 0, 0.9, 0, 0.95, 0.4, 0.5);
      if (i % 3 === 0) sparksOf(s, [x, floorY(x, z) + 0.3, z], b, { n: 3, speed: 8, up: 1.2, size: 0.22 }, j + side);
    }
  }
};
/** One pair of walls of earth `u` along the lane, `b` seconds after the shell went by. */
function furrow(s: Brood, o: Omen, i: number, u: number, b: number): void {
  const ahead = NEAR + (FAR - NEAR) * u;
  const [mx, mz] = from(o, ahead, 0);
  if (b < 0.12) s.air.fire.field.ring(mx, mz, 0, HALF * (0.5 + 0.35 * dice(o.seed + i, 8)), 0, 1, 0.8, 0.8);
  for (const side of [-1, 1]) {
    const j = o.seed + i * 9 + side;
    const off = side * (HALF * (0.5 + 0.3 * dice(j, 5)) + 2.4 * spent(b * 6));
    const [x, z] = from(o, ahead + 2.4 * (dice(j, 1) - 0.5), off);
    // the wave of the lane stands higher than two houses, breaks outwards, and lies there
    crustPlate(s.air, x, z, Math.PI / 2 - o.yaw - (side * Math.PI) / 2, b, 4 + 8.5 * dice(j, 2) ** 1.6, j, 0.3, 0.6);
    // broken rock before the great slabs
    const [fx, fz] = from(o, ahead + 1.3, off * 1.32);
    const skew = Math.PI / 2 - o.yaw - (side * Math.PI) / 2 + 1.1 * (dice(j, 6) - 0.5);
    crustPlate(s.air, fx, fz, skew, b - 0.04, 2 + 3.4 * dice(j, 7), j + 3, 0.4, 0.4);
    const [y, up] = [floorY(x, z), 9 * spent(b * 6)];
    for (let k = 0; k < 4 && b < 1.7; k++) {
      const [w, d] = [2.4 * (dice(j + k, 9) - 0.5), (dice(j + k, 10) - 0.5) * 3];
      s.dust(x + d, y + 1 + up * (0.2 + 0.32 * k), z + w, 2 + b * 2.8, j + k * 7, 0.05 + b * 0.54, CLOD);
    }
  }
  s.hurl(mx, mz, 2, b, 5, 17 + 7 * dice(o.seed + i, 3), 2.3, o.seed + i * 31);
  const w = { r: 1.2, long: 2.2, yaw: o.yaw, high: 5 + 5 * dice(o.seed + i, 4), out: 1 };
  coronaRing(s, mx, mz, b, w, o.seed + i * 3);
}
export const slugShow: OmenShow = (s, o, a) => {
  camShake(a < FLIGHT ? 0.14 : 0.14 * Math.exp(-(a - FLIGHT) * 6));
  const n = 13;
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const b = a - FLIGHT * u;
    if (b > 0 && b < 2.4) furrow(s, o, i, u, b);
  }
  muzzle(s, o, a);
  if (a > ECHO) return;
  const u = unit(a / FLIGHT);
  const ahead = NEAR + 2 + (FAR - NEAR - 2) * u;
  const [x, z] = from(o, ahead, 0);
  const y = floorY(x, z) + 8.5 * (1 - unit(u * 2.4)) + 1.9;
  const way: Point = [Math.sin(o.yaw), u < 0.4 ? -0.32 : 0.05, Math.cos(o.yaw)];
  s.iron.slug([x, y, z], way, 8.5, a * 26 * (1 - u * 0.6), 1.25);
  if (u < 1) {
    const [bx, bz] = from(o, Math.max(NEAR, ahead - 15), 0);
    s.air.beam([bx, y + 0.5, bz], [x, y, z], 3.2, HOT, 3, 0.2);
    for (let i = 0; i < 3; i++)
      s.air.jet(x, y, z, -way[0], 0.12 * (i - 1), -way[2], 9 + 4 * dice(i, Math.floor(a * 40)), 3, HOT, i * 9, 0.2);
  } else sparksOf(s, [x, y, z], a - FLIGHT, { n: 26, speed: 17, up: 1.1 }, o.seed);
};
/** Steam and fire out of his chest, sideways as well as ahead. */
function muzzle(s: Brood, o: Omen, a: number): void {
  const [x, z] = from(o, 5, 0);
  const at = [x, o.y + 9.6, z] as const;
  steam(s, at, a, { n: 16, far: 8, size: 1.5 }, o.seed);
  sparksOf(s, at, a, { n: 34, speed: 30, yaw: o.yaw, up: 0.5 }, o.seed);
  dustWall(s, o.x, o.z, 3, 11, a, 28, 1.6, o.seed);
  if (a < 0.16)
    for (const turn of [-0.95, -0.4, 0, 0.4, 0.95]) {
      const [dx, dz] = [Math.sin(o.yaw + turn), Math.cos(o.yaw + turn)];
      s.air.jet(x, at[1], z, dx, 0, dz, 13 * (1 - Math.abs(turn) * 0.45), 4, HOT, turn * 9, a * 4);
    }
}
/** The fourth beat: the trench goes up from its far end back to him. */
export const echoShow: OmenShow = (s, o, a) => {
  camShake(a < HEARTBEATS.back ? 0.11 : 0.13 * Math.exp(-(a - HEARTBEATS.back) * 6));
  const n = 9;
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const b = a - HEARTBEATS.back * u;
    if (b <= 0 || b > 2.4) continue;
    const j = o.seed + i * 41;
    const [x, z] = from(o, FAR - (FAR - NEAR) * u, (dice(j, 1) - 0.5) * 2);
    const y = floorY(x, z);
    const great = i === 0 ? 1.5 : 1;
    coronaRing(s, x, z, b, { r: 2.6 * great, high: (10 + 4 * dice(j, 2)) * great, out: 1.4 }, j);
    s.hurl(x, z, 1.4, b, 8, 20 * great, 2, j);
    sparksOf(s, [x, y + 2, z], b, { n: 12, speed: 19, up: 1.2 }, j);
    for (let k = 0; k < 7 && b < 1.8; k++) {
      const turn = (k / 7) * TAU;
      const r = 1.2 + 3.6 * spent(b * 5);
      const up = 1 + (3 + 9 * dice(j + k, 3)) * spent(b * 3.4);
      s.dust(x + Math.sin(turn) * r, y + up, z + Math.cos(turn) * r, 2.4 + b * 3, j + k, 0.05 + b * 0.52, CLOD);
    }
  }
};
