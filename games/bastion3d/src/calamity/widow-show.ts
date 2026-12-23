// What the pale widow does to the world: needles off her umbrella, red rain and its thorns, her coffin and those who
// rise before it, and the bats she becomes.
import { BAT_SWAP, PARASOL, SHOWER } from '../data/calamity-widow.ts';
import { dice } from '../fx/dice.ts';
import { camShake } from '../render/camera.ts';
import { groundY } from '../world/heights.ts';
import type { Omen } from './arena.ts';
import { BLOOD_MIST, batFlight, bloodCrown, bloodSpray, mist, ROSE, shards, thorns } from './blood-kit.ts';
import type { Brood } from './brood.ts';
import { stirred, unit } from './crags.ts';
import { brokeAt, type OmenShow, TAU } from './show-kit.ts';

/** A needle of crystal at `at`, pointing along `way`. */
function pin(s: Brood, at: readonly [number, number, number], way: readonly number[], j: number, heat: number): void {
  const d = Math.hypot(...way) || 1;
  s.sang.glass.put('shard', at, [way[0] / d, way[1] / d, way[2] / d], j, 3.6, 1.9, heat, 0);
}
/** One needle on its way from the rim to where it nails its mark. */
function needle(s: Brood, o: Omen, a: number, i: number, tx: number, tz: number): void {
  const j = o.seed + i * 13;
  const late = 0.05 * dice(j, 1);
  const u = (a - late) / (PARASOL.flight - late);
  const ty = groundY(tx, tz) + 1.3;
  const side = (i - 4) * 0.9;
  const [s0, c0] = [Math.sin(o.yaw), Math.cos(o.yaw)];
  const from = [o.x - c0 * side, o.y + 1.5 * Math.sin(i * 2), o.z + s0 * side] as const;
  if (u > 0 && u < 1) {
    // a bead that slows, sets, and is gone
    const v = u < 0.45 ? 0.22 * (u / 0.45) ** 0.5 : 0.22 + 0.78 * ((u - 0.45) / 0.55) ** 2;
    const at = [0, 1, 2].map((k) => from[k] + ([tx, ty, tz][k] - from[k]) * v) as [number, number, number];
    const way = [tx - from[0], ty - from[1], tz - from[2]];
    if (u < 0.4) s.sang.blood.gob(...at, way[0], way[1], way[2], 0.75, 0.9);
    else {
      pin(s, at, way, j, 1.6);
      s.sang.strand(
        from.map((f, k) => at[k] + (f - at[k]) * 0.35),
        at,
        0.28,
        j,
        0.9,
      );
    }
    return;
  }
  const b = a - PARASOL.flight;
  if (b <= 0) return;
  // it stands in him for a moment before it goes to pieces
  if (b < 0.45) pin(s, [tx, ty + 0.6, tz], [tx - from[0], ty - from[1], tz - from[2]], j, 0.8 + b);
  shards(s, [tx, ty, tz], b - 0.45, 7, 6, 1.1, j);
  bloodSpray(s, [tx, ty, tz], b, 7, 6, 0.42, j, Math.atan2(tx - o.x, tz - o.z));
}
export const needlesShow: OmenShow = (s, o, a) => {
  if (a < 0.25) bloodSpray(s, [o.x, o.y, o.z], a, 12, 9, 0.35, o.seed, o.yaw);
  for (let i = 0; i * 2 < o.path.length; i++) needle(s, o, a, i, o.path[i * 2], o.path[i * 2 + 1]);
};
/** A pact called in: the crystal stands up out of the wound. */
export const bloomShow: OmenShow = (s, o, a) => {
  camShake(0.012 * Math.exp(-a * 10));
  thorns(s, o.x, o.z, a, { r: 0.8, n: 7, long: 3.6, stands: 0.28, lean: 0.9 }, o.seed);
  bloodCrown(s, o.x, o.z, a, 0.9, 3.4, o.seed);
  if (a < 0.3) s.air.glow(o.x, o.y + 1.8, o.z, 3.4, ROSE, 0.8 * (1 - a / 0.3));
};
/** One shower on (x, z), `b` seconds after it strikes; it begins to fall before that. */
function downpour(s: Brood, o: Omen, x: number, z: number, b: number, i: number): void {
  const y = groundY(x, z);
  const { size: r, seed } = o;
  if (b > -0.32 && b < 0.42)
    for (let k = 0; k < 84; k++) {
      const j = seed + i * 97 + k * 5;
      const [turn, far] = [dice(j, 1) * TAU, r * Math.sqrt(dice(j, 2))];
      const h = 26 * (1 - (b + 0.32 - 0.36 * dice(j, 3)) / 0.32);
      if (h < 0 || h > 26) continue;
      // it slants, the way the umbrella threw it
      const [px, pz] = [
        x + Math.sin(turn) * far - Math.sin(o.yaw) * h * 0.4,
        z + Math.cos(turn) * far - Math.cos(o.yaw) * h * 0.4,
      ];
      const up = 4.5 + 3 * dice(j, 4);
      s.sang.strand(
        [px, y + h, pz],
        [px - Math.sin(o.yaw) * up * 0.4, y + h + up, pz - Math.cos(o.yaw) * up * 0.4],
        0.95,
        j,
        0.2,
      );
    }
  if (b <= 0) return;
  camShake(0.016 * Math.exp(-b * 9));
  s.sang.spill(x, z, r * 1.05, seed + i, b / 6);
  bloodCrown(s, x, z, b, r * 0.45, 2.6, seed + i, 3);
  for (let k = 0; k < 5; k++) {
    const turn = (k / 5) * TAU + i;
    bloodSpray(
      s,
      [x + Math.sin(turn) * r * 0.6, y + 0.2, z + Math.cos(turn) * r * 0.6],
      b,
      6,
      6,
      0.4,
      seed + k * 31 + i * 7,
    );
  }
  thorns(s, x, z, b - SHOWER.thorns, { r: r * 0.9, n: 15, long: 4.6, stands: 0.5 }, seed + i * 53);
  mist(s, [x, y + 0.6, z], b, 9, r, 1.4, seed + i * 19);
}
export const showerShow: OmenShow = (s, o, a) => {
  const cut = brokeAt(o, a);
  // what the umbrella threw up
  if (a < 0.45)
    for (let k = 0; k < 26; k++) {
      const j = o.seed + k * 3;
      const [turn, v] = [dice(j, 1) * TAU, 6 * dice(j, 2)];
      const y = o.y + 46 * a * (0.7 + 0.5 * dice(j, 3));
      s.sang.blood.gob(o.x + Math.sin(turn) * v * a, y, o.z + Math.cos(turn) * v * a, 0, 40, 0, 0.9 * dice(j, 4), 0.9);
    }
  for (let i = 0; i < SHOWER.falls; i++) {
    const at = SHOWER.first + SHOWER.beat * i;
    if (cut >= 0 && a - cut < at) continue;
    downpour(s, o, o.path[i * 2], o.path[i * 2 + 1], a - at, i);
  }
};
/** The ground breaks where the coffin comes through. */
export const coffinShow: OmenShow = (s, o, a) => {
  camShake(0.03 * Math.exp(-a * 6));
  stirred(s, o.x, o.z, a, 3.6, 16, o.seed);
  bloodCrown(s, o.x, o.z, a - 0.08, 2.4, 6, o.seed);
  s.sang.spill(o.x, o.z, 5.5, o.seed, a / 8.5);
  mist(s, [o.x, o.y + 1, o.z], a, 12, 5, 1.8, o.seed);
};
export const wellingShow: OmenShow = (s, o, a) => {
  s.sang.spill(o.x, o.z, 2.5, o.seed, a / 5);
  bloodCrown(s, o.x, o.z, a, 1.2, 5.2, o.seed, 1);
  bloodCrown(s, o.x, o.z, a - 0.16, 0.9, 6.6, o.seed + 5, 0.6);
};
export const splintersShow: OmenShow = (s, o, a) => {
  camShake(0.02 * Math.exp(-a * 8));
  for (const h of [1.5, 4, 6.5]) shards(s, [o.x, o.y + h, o.z], a, 13, 9, 2.4, o.seed + h * 10);
  s.hurl(o.x, o.z, 1, a, 10, 8, 1.1, o.seed);
  bloodCrown(s, o.x, o.z, a, 1.8, 5, o.seed);
};
export const lungeShow: OmenShow = (s, o, a) => {
  const [dx, dz] = [Math.sin(o.yaw), Math.cos(o.yaw)];
  const y = o.y + 4.2;
  if (a < 0.16)
    s.sang.strand(
      [o.x + dx, y, o.z + dz],
      [o.x + dx * o.size, y - 0.3, o.z + dz * o.size],
      0.5 * (1 - a / 0.16),
      o.seed,
      1.4,
    );
  bloodSpray(s, [o.x + dx * o.size, y - 1, o.z + dz * o.size], a, 9, 7, 0.35, o.seed, o.yaw);
};
export const boltShow: OmenShow = (s, o, a) => {
  const [tx, tz] = o.path;
  const ty = groundY(tx, tz) + 1.2;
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
/** She comes apart into bats, they bite, and gather where she will be. */
export const batsShow: OmenShow = (s, o, a) => {
  const [tx, tz] = o.path;
  const [from, to] = [o.y, groundY(tx, tz)];
  const n = 95;
  for (let i = 0; i < n; i++) {
    const j = o.seed + i * 3;
    const u = (a - 0.12 * dice(j, 1)) / (BAT_SWAP.crosses - 0.16 + 0.1 * dice(j, 2));
    if (u <= 0 || u >= 1.25) continue;
    const [h, r] = [18 * dice(j, 3), 2 + 3.6 * dice(j, 4)];
    const own = [r * Math.sin(i), h, r * Math.cos(i)];
    const at = (x: number, y: number, z: number) => [x + own[0], y + own[1], z + own[2]] as const;
    batFlight(s, at(o.x, from, o.z), at(tx, to, tz), unit(u), 5.5, 2.1, j, unit((1.25 - u) * 4));
  }
  bloodCrown(s, o.x, o.z, a, 2.6, 5, o.seed, 3);
  s.sang.spill(o.x, o.z, 4, o.seed, a / 4);
  mist(s, [tx, to + 6, tz], a - 0.38, 14, 4.5, 2.2, o.seed);
  if (a < 0.5) s.dust(o.x, o.y + 6 + a * 8, o.z, 5 * (1 + a), o.seed, 0.25 + a, BLOOD_MIST);
};
