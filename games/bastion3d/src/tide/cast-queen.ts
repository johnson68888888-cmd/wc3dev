// How the empress's eddy and her two walls look.
import { beat, courtClip, TIDE } from '../data/tide.ts';
import { dice } from '../fx/cards.ts';
import { groundY } from '../world/heights.ts';
import type { Cast } from './court.ts';
import { fromCast, glide, sat, shown } from './lane.ts';
import type { Spray } from './spray.ts';
import { wallAt } from './waters.ts';
import { SHAPE } from './wet-ground.ts';

const PULLS = courtClip('QE', 'Eddy').hits ?? [];
function whirl(s: Spray, c: Cast, t: number, deep: number): void {
  const E = TIDE.eddy;
  // arms of the whirl: they are drawn in and rise as they near the middle
  const n = 84;
  for (let i = 0; i < n; i++) {
    const life = (dice(i + c.serial, 7) + t * (0.45 + deep * 0.9)) % 1;
    const r = E.r * (1 - life) ** 0.8;
    const turn = (i % 4) * 1.571 + life * 4.6 + t * 1.8 + dice(i, 8) * 0.5;
    const h = 0.1 + life ** 3 * (1 + deep * 3.4) * (0.4 + dice(i, 9));
    const [x, z] = [c.x + Math.cos(turn) * r, c.z + Math.sin(turn) * r];
    const size = (0.16 + 0.3 * dice(i, 10) ** 2) * sat(t * 1.6) * (1 - life * 0.3);
    s.melt.gob(
      x,
      groundY(x, z) + h,
      z,
      -Math.sin(turn) * 8 - Math.cos(turn) * 3,
      life * 3,
      Math.cos(turn) * 8 - Math.sin(turn) * 3,
      size,
      0.85 - life * 0.45,
    );
    if (i % 6 === 0) s.wet(x, z, 0, 0.7, 0.55, 0.6);
  }
  const hump = 0.35 + deep * 2.6;
  s.melt.curtain({
    x: c.x,
    z: c.z,
    yaw: t * 3,
    rx: 0.8 + deep * 0.4,
    rz: 0.8 + deep * 0.4,
    high: hump,
    out: -0.2,
    age: 0.6,
    rise: 0.4,
    hang: 9,
    fall: 1,
    run: 0,
    seed: c.serial,
  });
  s.halo(c.x, groundY(c.x, c.z) + hump * 0.7, c.z, 3 + deep * 3, 0.15 + deep * 0.3);
}
export function eddy(s: Spray, c: Cast, t: number): void {
  const E = TIDE.eddy;
  const [first, last] = [PULLS[0], PULLS[PULLS.length - 1]];
  s.ground.zone(SHAPE.disc, c.x, c.z, 0, E.r, 0, t / first, shown(c, t, last), 1);
  if (c.cut) return;
  const y = groundY(c.x, c.z);
  if (t < last) whirl(s, c, t, glide(t / last));
  PULLS.slice(0, -1).forEach((at, k) => {
    // each pull: a wall that starts at the edge and is dragged inwards
    const a = t - at;
    if (a <= 0 || a > 0.75) return;
    const u = glide(a / 0.34);
    const r = E.r * (1 - u * 0.8);
    s.melt.curtain({
      x: c.x,
      z: c.z,
      yaw: k,
      rx: r,
      rz: r,
      high: 1.5 + k * 0.6,
      out: -1.1,
      age: a,
      rise: 0.12,
      hang: 0.16,
      fall: 0.3,
      run: 0,
      seed: c.serial + k * 9,
    });
    if (a < 0.34) s.wet(c.x, c.z, r - 0.8, r + 0.4, 1, 0.9);
  });
  const a = t - last;
  if (a <= 0) return;
  s.burst(c.x, y, c.z, a, 4.6, c.serial);
  s.melt.curtain({
    x: c.x,
    z: c.z,
    yaw: 0,
    rx: 0.9,
    rz: 0.9,
    high: 8.5,
    out: 0.8,
    age: a,
    rise: 0.16,
    hang: 0.16,
    fall: 0.5,
    run: 0,
    seed: c.serial + 40,
  });
  s.ring(c.x, c.z, a, 1.6, E.r * 0.75, 1.5, 0.26, c.serial);
}

const CLAP = beat('QE', 'Walls');
function standing(s: Spray, c: Cast, t: number, side: number): void {
  const W = TIDE.walls;
  const up = 0.45;
  const gap = wallAt(t);
  const a = t - CLAP;
  const [x, , z] = fromCast(c, 0, side * (a < 0 ? gap : 0.35 + a * 1.4));
  const tall = 5.4 * glide((t - up) / 0.65);
  const lean = 0.5 + 1.6 * sat((t - W.from) / (CLAP - W.from));
  // it climbs out of the ground at the edge, waits there boiling, then comes on
  s.melt.curtain({
    x,
    z,
    yaw: c.yaw,
    rx: 0.55,
    rz: W.length / 2,
    high: Math.max(0.05, tall),
    out: lean,
    age: t - up,
    rise: 0.05,
    hang: CLAP - up + 0.06,
    fall: 0.5,
    run: 0,
    seed: c.serial + side,
  });
  if (t > up && a < 0.1)
    for (let i = 0; i < 9; i++) {
      const along = (dice(i + Math.floor(t * 9) * 13, 14) - 0.5) * W.length;
      const [px, py, pz] = fromCast(c, along, side * gap);
      s.gout(px, py + tall * 0.55, pz, 1.9, 2.2, i + c.serial, ((t * 2.6 + dice(i, 15)) % 1) * 0.8);
      if (i < 5) s.wet(px, pz, 0, 1.5, 0.8, 0.9);
      s.drop(px, py + tall, pz, -side * Math.cos(c.yaw) * -2, -3, side * Math.sin(c.yaw) * -2, 0.24, 0.8);
    }
}
export function walls(s: Spray, c: Cast, t: number): void {
  const W = TIDE.walls;
  s.ground.zone(SHAPE.strip, c.x, c.z, c.yaw, W.half, W.length / 2, t / CLAP, shown(c, t, CLAP), 0);
  if (c.cut) return;
  const a = t - CLAP;
  for (const side of [-1, 1]) standing(s, c, t, side);
  crash(s, c, a);
}
/** The two meet and burst upwards. */
function crash(s: Spray, c: Cast, a: number): void {
  const W = TIDE.walls;
  if (a <= 0) return;
  const mid = { x: c.x, z: c.z, yaw: c.yaw, run: 0 };
  s.melt.curtain({
    ...mid,
    rx: 0.5,
    rz: W.length / 2,
    high: 8.2,
    out: 1.6,
    age: a,
    rise: 0.15,
    hang: 0.16,
    fall: 0.5,
    seed: c.serial + 70,
  });
  s.melt.curtain({
    ...mid,
    rx: 1.6,
    rz: W.length / 2 + 0.4,
    high: 2.6,
    out: 3.2,
    age: a,
    rise: 0.13,
    hang: 0.08,
    fall: 0.42,
    seed: c.serial + 80,
  });
  for (let i = -3; i <= 3; i++) {
    const [x, y, z] = fromCast(c, i * 2.1, 0);
    s.scatter(x, y + 1.6, z, a, 14, 13, 6, 0.42, c.serial + i * 5);
    s.gout(x, y, z, 3.4, 6.4, i + c.serial, (a - Math.abs(i) * 0.02) / 0.75);
    s.mist(x, y + 1.6 + a, z, 4 + a * 3, i * 3, a / 1.7);
    if (a < 0.3) s.wet(x, z, 0, 1.6 + a * 14, 1, 1);
  }
}
