// The god-body's plain blows in the world: steel cracks the ground cleanly, bone tears it up; and the hammer of both.
import { FURY } from '../data/calamity-engine.ts';
import { dice } from '../fx/dice.ts';
import { throwRock } from '../fx/thrown.ts';
import { camShake } from '../render/camera.ts';
import { crustPlate } from '../sky/slab.ts';
import type { Omen } from './arena.ts';
import { type Brood, CLOD } from './brood.ts';
import { coronaRing, from, unit } from './crags.ts';
import { floorY } from './lens.ts';
import { dustWall, type OmenShow, plates, spent, TAU } from './show-kit.ts';

/** Sparks thrown from a point on arcs, up to `speed`; most of them along `yaw` if it is given. */
export function sparksOf(
  s: Brood,
  [x, y, z]: readonly [number, number, number],
  b: number,
  w: { n: number; speed: number; size?: number; hot?: number; yaw?: number; up?: number },
  seed: number,
): void {
  const { n, speed, size = 0.3, hot = 0.75, yaw, up = 0.8 } = w;
  if (b <= 0 || b > 1.5) return;
  for (let i = 0; i < n; i++) {
    const j = seed + i * 11;
    const life = 0.45 + 1.05 * dice(j, 1);
    if (b > life) continue;
    const turn = yaw === undefined ? dice(j, 2) * TAU : yaw + (dice(j, 2) - 0.5) * 1.3;
    const v = speed * (0.25 + 0.75 * dice(j, 3) ** 1.5);
    const lift = speed * up * (dice(j, 4) - 0.12);
    const [px, pz] = [x + Math.sin(turn) * v * b, z + Math.cos(turn) * v * b];
    const py = y + lift * b - 11 * b * b;
    if (py < floorY(px, pz)) continue;
    const left = 1 - b / life;
    const by = 0.035;
    s.iron.streak(
      [px - Math.sin(turn) * v * by, py - (lift - 22 * b) * by, pz - Math.cos(turn) * v * by],
      [px, py, pz],
      size * (0.4 + 0.6 * dice(j, 5)) * left,
      [1, 0.28 + 0.5 * hot * left, 0.05 + 0.4 * hot * left],
      j,
    );
  }
}
/** White steam that rolls outwards from (x, y, z) and rises. */
export function steam(
  s: Brood,
  [x, y, z]: readonly [number, number, number],
  b: number,
  w: { n: number; far: number; size: number },
  seed: number,
): void {
  if (b <= 0 || b > 1.9) return;
  for (let i = 0; i < w.n; i++) {
    const j = seed + i * 5;
    const turn = ((i + dice(j, 1)) / w.n) * TAU;
    const r = w.far * spent(b * 4.5) * (0.45 + 0.6 * dice(j, 2));
    const up = (dice(j, 3) - 0.4) * 3 + b * 2.4;
    const [px, pz] = [x + Math.sin(turn) * r, z + Math.cos(turn) * r];
    const py = Math.max(floorY(px, pz) + 0.5, y + up);
    s.dust(px, py, pz, w.size * (0.6 + 0.6 * dice(j, 4)) + b * 2.3, j, 0.3 + b * 0.36, [0.36, 0.37, 0.4]);
  }
}
/** The steel foot: the ground cracks in even plates and hardly any dust. */
export const stampShow: OmenShow = (s, o, a) => {
  camShake(0.02 * o.size * Math.exp(-a * 13));
  dustWall(s, o.x, o.z, 0.8 * o.size, 1.7 * o.size, a, 9, 0.55 * o.size, o.seed);
  for (let i = 0; i < 6; i++) {
    const turn = (i / 6) * TAU + o.yaw;
    const r = 1.55 * o.size;
    crustPlate(s.air, o.x + Math.sin(turn) * r, o.z + Math.cos(turn) * r, Math.PI / 2 - turn, a, 1 * o.size, i, 0.5, 0);
  }
};
/** The other is dragged after it: a scorched furrow with a little fire in it. */
export const dragShow: OmenShow = (s, o, a) => {
  if (a < 0.1) s.air.fire.field.ring(o.x, o.z, 0, 1, 0, 0.5, 0.8, 0.7);
  dustWall(s, o.x, o.z, 0.5, 1.4, a, 5, 0.5, o.seed);
  sparksOf(s, [o.x, o.y + 0.3, o.z], a, { n: 5, speed: 5, size: 0.2, yaw: o.yaw }, o.seed);
};
/** Air torn along the strip by the fist: pale threads that outrun the dust. */
function gust(s: Brood, o: Omen, a: number): void {
  if (a > 0.34) return;
  for (let i = 0; i < 16; i++) {
    const j = o.seed + i * 5;
    const b = a - 0.09 * dice(j, 4);
    if (b < 0) continue;
    const turn = dice(j, 1) * TAU;
    const wide = 0.7 + 1.9 * dice(j, 2);
    const head = 1 + 42 * b * (0.6 + 0.5 * dice(j, 3));
    const long = (1.5 + 5 * dice(j, 5)) * Math.max(0, 1 - b * 3);
    const [x, z] = from(o, head, Math.cos(turn) * wide);
    const [bx, bz] = from(o, head - long, Math.cos(turn) * wide * 0.7);
    const y = o.y + Math.sin(turn) * wide * 0.9 - head * 0.14;
    s.iron.streak([bx, y + long * 0.14, bz], [x, y, z], 0.1 + 0.12 * dice(j, 6), [0.13, 0.17, 0.22], j);
  }
  for (let i = 0; i < 5; i++) {
    const [x, z] = from(o, 1 + i * 2.6, 0);
    s.hurl(x, z, 1.5, a - i * 0.02, 4, 8, 1, o.seed + i * 40);
  }
}
/** The fist stops dead; what it drove before it goes on down the strip and lays the grass flat. */
export const jabShow: OmenShow = (s, o, a) => {
  camShake(0.06 * Math.exp(-a * 12));
  sparksOf(s, [o.x, o.y, o.z], a, { n: 16, speed: 24, yaw: o.yaw, up: 0.35 }, o.seed);
  if (a > 1.2) return;
  const run = spent(a * 9);
  for (let i = 0; i < 46; i++) {
    const j = o.seed + i * 3;
    const u = dice(j, 1);
    const turn = dice(j, 2) * TAU;
    const wide = (0.5 + 2.6 * u) * (0.35 + run);
    const [x, z] = from(o, 0.6 + 9 * u * run, Math.cos(turn) * wide);
    const y = Math.max(floorY(x, z) + 0.4, o.y - 2.6 * u + Math.sin(turn) * wide * 0.8);
    s.dust(x, y, z, 0.6 + 0.9 * u + a * 2.2, j, 0.24 + a * 0.6, i % 3 ? CLOD : [0.34, 0.35, 0.38]);
  }
  gust(s, o, a);
  for (let i = 0; i < 18; i++) {
    const ahead = FURY.jab.from - 8 + (i >> 1) * 1.9;
    const side = i % 2 ? 1 : -1;
    const [x, z] = from(o, ahead, side * (1.6 + 1.5 * run));
    crustPlate(
      s.air,
      x,
      z,
      Math.PI / 2 - o.yaw - (side * Math.PI) / 2,
      a - i * 0.01,
      1.5 + 1.3 * dice(o.seed + i, 6),
      o.seed + i,
      0.16,
      0,
    );
  }
};
/** The claw comes up out of the ground and takes the turf with it. */
export const upheaveShow: OmenShow = (s, o, a) => {
  camShake(0.065 * Math.exp(-a * 10));
  const { from: near, to } = FURY.rip;
  const [mx, mz] = from(o, (near + to) / 2, -1.2);
  s.grooves.lay(mx, floorY(mx, mz) + 0.07, mz, (to - near) * 1.15, Math.PI - o.yaw, o.seed, a / 6);
  for (let i = 0; i < 30; i++) {
    const j = o.seed + i * 3;
    const u = Math.floor(i / 5) / 6;
    const b = a - 0.1 * u;
    if (b <= 0) continue;
    const [x, z] = from(o, near + (to - near) * u + dice(j, 1) * 1.4, ((i % 5) - 2) * 1.05 - 1);
    if (i % 5 !== 2)
      crustPlate(
        s.air,
        x,
        z,
        -Math.PI / 2 - o.yaw + dice(j, 2) - 0.5,
        b,
        2.2 + 3.6 * u * (0.6 + 0.6 * dice(j, 4)),
        j,
        0.24,
        0.5,
      );
    if (b < 1.3) s.dust(x, floorY(x, z) + 0.6 + b * 3, z, 1.2 + b * 2.3, j, 0.05 + b * 0.68, CLOD);
  }
  for (let i = 0; i < 4; i++) {
    const [x, z] = from(o, near + 2 + i * 2.6, -1);
    s.hurl(x, z, 0.7, a - 0.03 * i, 7, 13 + 2.6 * i, 1.8, o.seed + i * 50);
    if (a > 0.03 * i && a < 0.03 * i + 0.1) s.air.fire.field.ring(x, z, 0, 1.5, 0, 0.95, 0.9, 0.8);
    const w = { r: 0.7, long: 1.9, yaw: o.yaw, high: 3 + 2.1 * i, out: 0.7 };
    coronaRing(s, x, z, a - 0.03 * i, w, o.seed + i * 13);
  }
  const [tx, tz] = from(o, 8.2, 2.5);
  sparksOf(s, [tx, floorY(tx, tz) + 5, tz], a, { n: 34, speed: 20, hot: 0.5 }, o.seed);
};
/** The melt runs out along cracks from under the fists. */
function spokes(s: Brood, o: Omen, a: number): void {
  if (a > 0.4) return;
  for (let i = 0; i < 7; i++) {
    const turn = o.yaw + (i / 7) * TAU + 0.5 * dice(o.seed + i, 1);
    const r = o.size * (2.5 + 8 * unit(a / 0.3) * (0.6 + 0.5 * dice(o.seed + i, 2)));
    s.air.fire.field.ring(o.x + Math.sin(turn) * r, o.z + Math.cos(turn) * r, 0, 0.85, 0, 0.9, 0.9, 0.6);
  }
}
/** Both fists: the ground bursts under them, with the fire that lies beneath. */
export const hammerShow: OmenShow = (s, o, a) => {
  const { size: k } = o;
  camShake(0.095 * k * Math.exp(-a * 8));
  if (a < 0.1) s.air.fire.field.ring(o.x, o.z, 0, 3.4 * k, 0, 1, 0.9, 0.9);
  if (k < 1.5) s.hole(o.x, o.y, o.z, 1.5 * k, o.seed, a / 5);
  plates(s, o.x, o.z, 3 * k, a, 11, 3.7 * k, o.seed);
  plates(s, o.x, o.z, 5.4 * k, a - 0.06, 15, 2.5 * k, o.seed + 90);
  coronaRing(s, o.x, o.z, a, { r: 1.9 * k, high: 7.5 * k, out: 1.8 }, o.seed);
  coronaRing(s, o.x, o.z, a - 0.07, { r: 4.6 * k, high: 3 * k, out: 3 }, o.seed + 5);
  spokes(s, o, a);
  dustWall(s, o.x, o.z, 2.4 * k, 6.2 * k, a, 26, 1.5, o.seed);
  s.hurl(o.x, o.z, 1.4, a, 14, 12 + 3 * k, 1.5 * k, o.seed);
  s.air.fire.stand(o.x, o.z, 0);
  throwRock(s.air.fire, 0, 0, a, 22, 0.6, 9 * k, o.seed, 0);
  sparksOf(s, [o.x, o.y + 1, o.z], a, { n: 46, speed: 22 * k }, o.seed + 7);
};
/** The claw takes hold of the ground to swing him round: a trench full of sparks. */
export const digShow: OmenShow = (s, o, a) => {
  camShake(0.05 * Math.exp(-a * 9));
  const turned = Math.PI * 0.94;
  for (let i = 0; i < 16; i++) {
    const u = i / 15;
    const b = a - 0.26 * u;
    if (b <= 0) continue;
    const turn = o.yaw + turned * u;
    // the claw is on his left, 4.4 m out
    const mid = [o.x + Math.cos(o.yaw) * -4.4, o.z + Math.sin(o.yaw) * 4.4];
    const [x, z] = [mid[0] + Math.cos(turn) * 4.6, mid[1] - Math.sin(turn) * 4.6];
    if (b < 0.1) s.air.fire.field.ring(x, z, 0, 1.1, 0, 0.9, 0.8, 0.8);
    crustPlate(s.air, x, z, -turn, b, 1.2 + 1.5 * dice(o.seed + i, 1), o.seed + i, 0.2, 0.9);
    if (i % 3 === 0) sparksOf(s, [x, floorY(x, z) + 0.4, z], b, { n: 6, speed: 13, up: 0.9 }, o.seed + i * 31);
    s.dust(x, floorY(x, z) + 0.5 + b * 1.6, z, 1.3 + b * 2.3, i, 0.05 + b * 0.6, CLOD);
  }
};
/** One pass of the ram: turf is thrown up on both sides behind him and stays torn. */
export const dashShow: OmenShow = (s, o, a) => {
  const [long, over] = o.path;
  const wild = o.size;
  camShake(a < over ? 0.045 : 0.045 * Math.exp(-(a - over) * 9));
  const n = Math.min(24, Math.ceil(long * 0.8));
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const b = a - over * u;
    if (b <= 0 || b > 2.2) continue;
    const j = o.seed + i * 7;
    for (const side of [-1, 1]) {
      const [x, z] = from(o, long * u, side * (1.9 + 1.3 * spent(b * 7) + 0.8 * dice(j, side + 3)));
      const turn = Math.PI / 2 - o.yaw - (side * Math.PI) / 2;
      if (i % 2) crustPlate(s.air, x, z, turn, b, 2 + 1.1 * wild * dice(j, 5), j + side, 0.28, 0.4);
      s.dust(x, floorY(x, z) + 0.6 + b * 1.7, z, 1.3 + b * 2.4, j + side, 0.06 + b * 0.55, CLOD);
    }
    const [x, z] = from(o, long * u, 0);
    if (b < 0.1) s.air.fire.field.ring(x, z, 0, 1.3 + 0.6 * dice(j, 7), 0, 0.65, 0.8, 0.7);
    if (i % 3 === 0) s.hurl(x, z, 1.5, b, 4, 7 + 2 * wild, 1, j);
  }
};
