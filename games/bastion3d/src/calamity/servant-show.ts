// What the widow's three servants do to the world: the guard's flying crescents, the warlock's star of blood, and the
// ring of spires that the executioner's scythe tears out of the ground.
import { BLOOD_STAR, HARVEST, MOONS } from '../data/calamity-retinue.ts';
import { dice } from '../fx/dice.ts';
import { camShake } from '../render/camera.ts';
import { BLOOD_MIST, bloodCrown, bloodSpire, bloodSpray, mist, ROSE, shards, thorns } from './blood-kit.ts';
import type { Brood } from './brood.ts';
import { from, stirred, unit } from './crags.ts';
import { floorY } from './lens.ts';
import { type OmenShow, spent, TAU } from './show-kit.ts';

export const lungeShow: OmenShow = (s, o, a) => {
  const [x, z] = from(o, 2 + o.size * 0.8 * spent(a * 22), 0);
  s.sang.claw([x, o.y + 3.8, z], o.yaw, 1.2, 2.4, 6, 1 - a / 0.2, o.seed, 1);
  const [tx, tz] = from(o, o.size, 0);
  bloodSpray(s, [tx, floorY(tx, tz) + 2, tz], a, 9, 7, 0.35, o.seed, o.yaw);
};
export const boltShow: OmenShow = (s, o, a) => {
  const [tx, tz] = o.path;
  const ty = floorY(tx, tz) + 1.2;
  const u = a / o.size;
  if (u < 1)
    for (let i = 0; i < 9; i++) {
      const v = u - i * 0.035;
      if (v < 0) continue;
      const p = [o.x + (tx - o.x) * v, o.y + (ty - o.y) * v + 5 * v * (1 - v), o.z + (tz - o.z) * v] as const;
      s.sang.blood.gob(...p, (tx - o.x) * 2, 0, (tz - o.z) * 2, i ? 0.6 - i * 0.05 : 1, 0.9);
    }
  bloodSpray(s, [tx, ty, tz], a - o.size, 12, 7, 0.45, o.seed);
};
export const mowShow: OmenShow = (s, o, a) => {
  camShake(0.014 * Math.exp(-a * 10));
  const [x, z] = from(o, o.size * (0.72 + 0.35 * spent(a * 14)), 0);
  s.sang.claw([x, o.y + 2.6, z], o.yaw, 0.08, 6.4, 7, 1 - a / 0.3, o.seed, 2);
  for (let i = 0; i < 6; i++) {
    const w = 0.9 - 0.36 * i;
    const [px, pz] = from(o, o.size * 0.8 * Math.cos(w), o.size * 0.8 * Math.sin(w));
    bloodSpray(s, [px, floorY(px, pz) + 1.4, pz], a - 0.012 * i, 5, 9, 0.5, o.seed + i * 11, o.yaw - w - 0.8);
  }
};
/** `path`: which of the three it is: across, back, and straight down. */
export const moonShow: OmenShow = (s, o, a) => {
  const [k] = o.path;
  const u = a / MOONS.over;
  camShake(0.012 * Math.exp(-a * 9));
  const tilt = [0.3, -0.45, 1.35][k];
  const far = 2 + (o.size - 2) * unit(u);
  const [x, z] = from(o, far, 0);
  if (u < 1.35)
    s.sang.claw([x, floorY(x, z) + (k === 2 ? 3.2 : 3), z], o.yaw, tilt, 4.6, 6.5, unit(1.35 - u) ** 0.6, o.seed, 1);
  for (let i = 0; i < 6; i++) {
    const at = 3 + ((o.size - 3) * i) / 5;
    const b = a - (at / o.size) * MOONS.over;
    const [px, pz] = from(o, at, (dice(o.seed + i, 1) - 0.5) * 2.6);
    bloodSpray(s, [px, floorY(px, pz) + 0.8, pz], b, 5, 7, 0.45, o.seed + i * 13, o.yaw);
    if (k === 2) thorns(s, px, pz, b, { r: 0.9, n: 3, long: 3.4, stands: 0.3, lean: 0.6 }, o.seed + i * 29);
  }
};
/** The star while it is gathered, `grown` 0..1; also what the view hangs over his hands before he throws it. */
export function bloodStar(
  s: Brood,
  p: readonly [number, number, number],
  grown: number,
  now: number,
  seed: number,
): void {
  if (grown <= 0) return;
  const r = 2.5 * grown;
  for (let i = 0; i < 16; i++) {
    const h = 1 - (2 * (i + 0.5)) / 16;
    const turn = i * 2.4 + now * 3;
    const w = Math.sqrt(1 - h * h);
    const way = [Math.sin(turn) * w, h, Math.cos(turn) * w] as const;
    const own = r * (0.75 + 0.5 * dice(seed + i, 1));
    const at = [p[0] + way[0] * own * 0.42, p[1] + way[1] * own * 0.42, p[2] + way[2] * own * 0.42];
    s.sang.glass.put('shard', at, way, i, own * 1.25, own * 0.9, 0.5 + 1.4 * grown, 0);
  }
  s.air.glow(...p, r * 1.5, ROSE, 0.45 * grown);
}
/** It is thrown over them, goes to pieces and rains spears that stand a moment and burst. `path`: where it was. */
export const starfallShow: OmenShow = (s, o, a) => {
  const [fx, fy, fz] = o.path;
  const [tx, ty, tz] = [o.x, o.y + 12, o.z];
  const u = a / 0.13;
  if (u < 1) bloodStar(s, [fx + (tx - fx) * u, fy + (ty - fy) * u, fz + (tz - fz) * u], 1, a * 4, o.seed);
  shards(s, [tx, ty, tz], a - 0.13, 14, 8, 1.3, o.seed);
  for (let i = 0; i < 15; i++) {
    const j = o.seed + i * 11;
    const lands = BLOOD_STAR.falls + BLOOD_STAR.lasts * dice(j, 1);
    const [turn, far] = [i * 2.4, o.size * Math.sqrt((i + 0.5) / 15)];
    const [x, z] = [o.x + Math.sin(turn) * far, o.z + Math.cos(turn) * far];
    const y = floorY(x, z);
    const v = unit((a - lands + 0.2) / 0.2);
    if (a < 0.13 || v <= 0) continue;
    const way = [x - tx, y - ty, z - tz] as const;
    const long = 4.6 + 1.6 * dice(j, 2);
    const b = a - BLOOD_STAR.bursts - 0.06 * dice(j, 3);
    if (b <= 0) {
      const d = Math.hypot(...way);
      const back = (long * 0.3) / d;
      const p = [0, 1, 2].map((k) => [tx, ty, tz][k] + way[k] * (v ** 2 - back));
      const heat = 0.5 + 1.8 * unit(1 + b / 0.2) ** 2;
      s.sang.glass.put(
        'shard',
        p,
        way.map((w) => w / d),
        j,
        long,
        2.1,
        heat,
        0,
      );
    }
    bloodSpray(s, [x, y + 0.5, z], a - lands, 5, 7, 0.45, j);
    s.hurl(x, z, 0.2, a - lands, 2, 6, 0.7, j);
    shards(s, [x, y + 1.6, z], b, 6, 8, 1.3, j);
    if (i % 3 === 0) bloodCrown(s, x, z, b, 1, 3.6, j, 2);
  }
  camShake(
    a > BLOOD_STAR.falls && a < BLOOD_STAR.falls + BLOOD_STAR.lasts
      ? 0.012
      : 0.022 * Math.exp(-Math.abs(a - BLOOD_STAR.bursts) * 9),
  );
};
/** The blade goes in, the ground runs together towards it, and comes up as a ring of spires. */
export const harvestShow: OmenShow = (s, o, a) => {
  camShake(0.04 * Math.exp(-a * 7));
  stirred(s, o.x, o.z, a, 4, 18, o.seed);
  bloodCrown(s, o.x, o.z, a, 2.4, 6.5, o.seed, 4);
  s.sang.spill(o.x, o.z, o.size * 0.95, o.seed, a / 6);
  if (a < HARVEST.bursts + 0.05)
    for (let i = 0; i < 14; i++) {
      const turn = (i / 14) * TAU;
      const r = o.size * (1.15 - 0.9 * unit((a - 0.12) / (HARVEST.bursts - 0.12)) ** 2);
      const [x, z] = [o.x + Math.sin(turn) * r, o.z + Math.cos(turn) * r];
      const y = floorY(x, z) + 0.6;
      s.sang.strand([x, y, z], [x + Math.sin(turn) * 3.5, y + 0.2, z + Math.cos(turn) * 3.5], 0.9, o.seed + i, 0.9);
      s.sang.blood.gob(x, y, z, -Math.sin(turn) * 20, 2, -Math.cos(turn) * 20, 0.8, 0.9);
    }
  const b = a - HARVEST.bursts;
  for (let i = 0; i < 9; i++) {
    const turn = (i / 9) * TAU + 0.2;
    const r = o.size * (i % 2 ? 0.62 : 0.88);
    const w = { turn, lean: 0.42, long: i % 2 ? 6.6 : 5, stands: 0.55 };
    bloodSpire(s, o.x + Math.sin(turn) * r, o.z + Math.cos(turn) * r, b - 0.02 * i, w, o.seed + i * 43);
  }
  if (b <= 0) return;
  camShake(0.04 * Math.exp(-b * 8));
  bloodSpray(s, [o.x, o.y + 1, o.z], b, 22, 14, 0.8, o.seed + 9);
  mist(s, [o.x, o.y + 1, o.z], b, 10, o.size, 1.8, o.seed);
  if (b < 0.4) s.dust(o.x, o.y + 2, o.z, 4 + b * 5, o.seed, 0.2 + b, BLOOD_MIST);
};
