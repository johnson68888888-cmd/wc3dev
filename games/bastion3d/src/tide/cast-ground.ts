// How the water that breaks on the ground looks: the hammer's fan, the fallen veil and the backflow of a full mark.
import { beat, TIDE } from '../data/tide.ts';
import { dice } from '../fx/cards.ts';
import { groundY } from '../world/heights.ts';
import type { Cast } from './court.ts';
import { fromCast, glide, sat, shown } from './lane.ts';
import { LUME, type Spray } from './spray.ts';
import { SHAPE } from './wet-ground.ts';

const SLAM = beat('T1', 'Slam');
function sweat(s: Spray, c: Cast, t: number): void {
  const S = TIDE.slam;
  // the ground sweats before it: water creeps in from the whole fan to where the hammer will fall
  const u = glide(t / SLAM);
  for (let i = 0; i < 16; i++) {
    const run = (dice(i + c.serial, 5) + t * 0.9) % 1;
    const d = S.ahead + (1 - run) * S.length * 0.8;
    const [x, y, z] = fromCast(c, d * Math.cos((dice(i, 6) - 0.5) * 1.1), d * Math.sin((dice(i, 6) - 0.5) * 1.1));
    s.melt.gob(x, y + 0.12, z, -Math.sin(c.yaw) * 6, 0, -Math.cos(c.yaw) * 6, 0.16 * u, 0.5);
  }
}
function comb(s: Spray, c: Cast, row: number, a: number): void {
  const S = TIDE.slam;
  const d = 3.4 + row * 1.25;
  const age = a - (d - S.ahead) / S.speed;
  const high = 1.1 + row * 0.42;
  const n = 2 + (row >> 1);
  for (let i = 0; i < n; i++) {
    const turn = ((i + 0.5) / n - 0.5) * 2 * S.fan;
    const [x, , z] = fromCast(c, d * Math.cos(turn), d * Math.sin(turn));
    s.melt.curtain({
      x,
      z,
      yaw: c.yaw - turn,
      rx: ((d * S.fan) / n) * 1.05,
      rz: 0.3,
      high,
      out: 0.7,
      age,
      rise: 0.11,
      hang: 0.07,
      fall: 0.3,
      run: 0,
      seed: c.serial + row * 5 + i,
    });
    if (age > 0 && age < 0.2) s.wet(x, z, 0, 1.3, 0.95, 0.85);
    if (i % 2 === row % 2)
      s.scatter(x, groundY(x, z) + high * 0.5, z, age, 5, 5 + row * 0.6, 2.4, 0.24, c.serial + row * 11 + i);
  }
}
export function slam(s: Spray, c: Cast, t: number): void {
  const S = TIDE.slam;
  const reach = S.ahead + S.length;
  s.ground.zone(SHAPE.fan, c.x, c.z, c.yaw, reach, S.fan, t / SLAM, shown(c, t, SLAM + 0.2));
  const a = t - SLAM;
  if (c.cut) return;
  if (a < 0) {
    sweat(s, c, t);
    return;
  }
  const [hx, hy, hz] = fromCast(c, S.ahead, 0);
  s.burst(hx, hy, hz, a, 3, c.serial);
  // three combs of water run out, each taller than the one before, then the last falls over
  for (let row = 0; row < 6; row++) comb(s, c, row, a);
}

export function spill(s: Spray, c: Cast, t: number): void {
  const y = groundY(c.x, c.z);
  const V = TIDE.veil;
  // the shell slides down first, then the ring of it runs off
  if (t < 0.34)
    for (let i = 0; i < 120; i++) {
      const turn = i * 2.4;
      const r = 1.7 + 0.8 * dice(i, 17);
      const h = 6.2 * dice(i, 18) - 15 * t * t;
      if (h > 0)
        s.melt.gob(
          c.x + Math.cos(turn) * r,
          y + h,
          c.z + Math.sin(turn) * r,
          0,
          -14 * t - 6,
          0,
          0.16 + 0.2 * dice(i, 19),
          0.45,
        );
    }
  s.ground.zone(SHAPE.disc, c.x, c.z, 0, V.r, 0, t / 0.28, 1 - sat((t - 0.28) / 0.2));
  s.ring(c.x, c.z, t - 0.24, 1.8, V.r + 0.4, 2.6, 0.24, c.serial);
}
export function backflow(s: Spray, c: Cast, t: number): void {
  const R = TIDE.crown.r;
  s.ground.zone(SHAPE.disc, c.x, c.z, 0, R, 0, t / 0.3, 1 - sat((t - 0.3) / 0.2), 1);
  if (t < 0.36) {
    const r = R * (1 - glide(t / 0.32) * 0.85);
    s.melt.curtain({
      x: c.x,
      z: c.z,
      yaw: 0,
      rx: r,
      rz: r,
      high: 1.9,
      out: -0.9,
      age: t + 0.05,
      rise: 0.1,
      hang: 0.18,
      fall: 0.12,
      run: 0,
      seed: c.serial,
    });
    s.wet(c.x, c.z, r - 0.6, r + 0.3, 0.9, 0.8);
  }
  s.burst(c.x, groundY(c.x, c.z), c.z, t - 0.3, 3.1, c.serial);
  s.halo(c.x, groundY(c.x, c.z) + 1.4, c.z, 6, 0.7 * Math.exp(-Math.abs(t - 0.32) * 12), LUME);
}
