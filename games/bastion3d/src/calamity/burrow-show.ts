// Her way under the ground: the hole she goes in by, the furrow over her back, and the ground that bursts at the end.
import { BURROW } from '../data/calamity-matriarch.ts';
import { dice } from '../fx/dice.ts';
import { throwRock } from '../fx/thrown.ts';
import { camShake } from '../render/camera.ts';
import { crustPlate } from '../sky/slab.ts';
import { groundY } from '../world/heights.ts';
import { CLOD } from './brood.ts';
import { dustWall, gushOf, type OmenShow, plates, spent, TAU } from './show-kit.ts';

export const plungeShow: OmenShow = (s, o, a) => {
  camShake(0.05 * Math.exp(-a * 7));
  s.hole(o.x, o.y, o.z, 2.3, o.seed, a / 6);
  plates(s, o.x, o.z, 2.6, a, 13, 1.9, o.seed);
  plates(s, o.x, o.z, 4.2, a - 0.08, 11, 1.2, o.seed + 200);
  s.hurl(o.x, o.z, 1.5, a, 14, 11, 1.3, o.seed);
  dustWall(s, o.x, o.z, 2, 4.2, a, 24, 1.7, o.seed);
  s.air.fire.stand(o.x, o.z, 0);
  throwRock(s.air.fire, 0, 0, a, 22, 0.6, 9, o.seed, 0);
  // the rest of her keeps grinding the edge of the hole
  for (let i = 0; i < 16; i++) {
    const u = (a * 1.4 + i / 16) % 1;
    if (a > 1.1 + u) continue;
    const turn = i * 2.4;
    s.dust(
      o.x + Math.sin(turn) * (2 + u * 2),
      o.y + 0.5 + u * 1.7,
      o.z + Math.cos(turn) * (2 + u * 2),
      1.2 + u * 1.8,
      o.seed + i,
      0.1 + u * 0.8,
      CLOD,
    );
  }
};
/** The turf swells and breaks over her back as she goes under it. */
export const ridgeShow: OmenShow = (s, o, a) => {
  const [tx, tz] = o.path;
  const [lx, lz] = [tx - o.x, tz - o.z];
  const d = Math.hypot(lx, lz);
  const many = Math.max(6, Math.round(d / 0.8));
  const across = Math.atan2(-lx, lz);
  const run = o.size * 0.86;
  if (a < run) camShake(0.012);
  for (let i = 0; i < many; i++) {
    const u = (i + 0.5) / many;
    const b = a - u * run;
    if (b <= 0 || b > 2.4) continue;
    const j = o.seed + i;
    const side = i % 2 ? 1 : -1;
    const off = side * (0.55 + 0.5 * dice(j, 1));
    const [x, z] = [o.x + lx * u + Math.cos(across) * off, o.z + lz * u + Math.sin(across) * off];
    crustPlate(s.air, x, z, across + (side < 0 ? Math.PI : 0), b, 1.5 + 1.1 * dice(j, 2), j, 0.35, 0);
    if (b < 1.4) s.dust(x, groundY(x, z) + 0.5 + b, z, 1.2 + b * 2.4, j, 0.06 + b * 0.62, CLOD);
  }
  // the ground over the end of it shakes before it goes
  const near = Math.max(0, (a - run * 0.7) / (o.size - run * 0.7));
  if (near <= 0 || near > 1) return;
  for (let i = 0; i < 14; i++) {
    const u = (a * 3 + i / 14) % 1;
    const turn = i * 2.4;
    const r = BURROW.r * (0.35 + 0.6 * dice(i, 3));
    const [x, z] = [tx + Math.sin(turn) * r, tz + Math.cos(turn) * r];
    const size = 0.18 + 0.2 * dice(i, 5);
    s.air.fire.rock.push(
      x,
      groundY(x, z) + near * 1.1 * Math.sin(Math.PI * u),
      z,
      size,
      size,
      size,
      i,
      u * 4,
      u * 2,
      0,
    );
    s.dust(x, groundY(x, z) + 0.3 + u * 0.6, z, 0.8 + u, i, 0.25 + u * 0.6, CLOD);
  }
};
export const breachShow: OmenShow = (s, o, a) => {
  camShake(0.08 * Math.exp(-a * 6));
  s.hole(o.x, o.y, o.z, 3, o.seed, a / 7);
  plates(s, o.x, o.z, 3.4, a, 15, 3, o.seed);
  plates(s, o.x, o.z, 5.4, a - 0.07, 16, 1.9, o.seed + 300);
  s.hurl(o.x, o.z, 1.5, a, 26, 17, 2.1, o.seed);
  dustWall(s, o.x, o.z, 2.5, 7, a, 36, 2.2, o.seed);
  s.air.fire.stand(o.x, o.z, 0);
  throwRock(s.air.fire, 0, 0, a, 40, 0.95, 12, o.seed, 0);
  gushOf(s.gore, { ...o, y: o.y + 4 }, a, 26, 9, Math.PI, 0.45);
  // earth carried up with her, and pouring off her sides
  for (let i = 0; i < 46; i++) {
    const j = o.seed + i * 3;
    const lift = 7 + 11 * dice(j, 1);
    const y = o.y + 0.6 + lift * a * Math.exp(-a * 1.1) * 1.25 - 2.2 * a * a;
    if (a > 1.7 || y < o.y) continue;
    const turn = dice(j, 2) * TAU;
    const r = 1 + (1.2 + 2.4 * dice(j, 3)) * spent(a * 3);
    s.dust(o.x + Math.sin(turn) * r, y, o.z + Math.cos(turn) * r, 1.4 + a * 2.6, j, 0.04 + a * 0.55, CLOD);
  }
};
/** The front of her comes down: the ground is thrown off to both sides along its whole length. */
export const fallShow: OmenShow = (s, o, a) => {
  camShake(0.075 * Math.exp(-a * 7));
  const [dx, dz] = [Math.sin(o.yaw), Math.cos(o.yaw)];
  for (let i = 0; i < 44; i++) {
    const j = o.seed + i * 3;
    const side = i % 2 ? 1 : -1;
    const along = -8 + (i / 44) * 17;
    const r = 1.8 + (3 + 3 * dice(j, 1)) * spent(a * 5);
    const [x, z] = [o.x + dx * along + dz * side * r, o.z + dz * along - dx * side * r];
    if (a < 1.7) s.dust(x, groundY(x, z) + 0.5 + a * 1.2, z, 1.8 + a * 2.6, j, 0.05 + a * 0.55, CLOD);
    if (i % 2 === (i >> 1) % 2) continue;
    const off = 2.4 + 1.6 * dice(j, 2);
    const turn = Math.atan2(-dx * side, dz * side);
    crustPlate(
      s.air,
      o.x + dx * along + dz * side * off,
      o.z + dz * along - dx * side * off,
      turn,
      a - 0.02 * dice(j, 3),
      1.2 + 1.5 * dice(j, 4),
      j,
      0.7 + dice(j, 5),
      0,
    );
  }
  s.hurl(o.x + dx * 4, o.z + dz * 4, 2.5, a, 16, 11, 1.6, o.seed);
  s.air.fire.stand(o.x + dx * 4, o.z + dz * 4, 0);
  throwRock(s.air.fire, 0, 0, a, 20, 0.6, 12, o.seed, 0);
};
