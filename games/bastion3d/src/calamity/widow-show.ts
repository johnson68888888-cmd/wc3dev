// What the pale widow does to the world: the marks of her claws, red rain and its thorns, her coffins, and the bats she
// becomes.
import { BAT_SWAP, SHOWER, SUMMON } from '../data/calamity-widow.ts';
import { dice } from '../fx/dice.ts';
import { camShake } from '../render/camera.ts';
import type { Omen } from './arena.ts';
import { BLOOD_MIST, batFlight, bloodCrown, bloodSpray, mist, ROSE, shards, thorns } from './blood-kit.ts';
import { type Brood, CLOD } from './brood.ts';
import { crag, from, stirred, unit } from './crags.ts';
import { floorY } from './lens.ts';
import { brokeAt, type OmenShow, spent, TAU } from './show-kit.ts';

/** Five marks of a claw fly on from her hand, and where they passed the ground stands up in crystal. `path`: which way
 *  the hand went, how big it is, and how long the crystal stands. */
export const clawShow: OmenShow = (s, o, a) => {
  const [side, big, stands] = o.path;
  camShake(0.018 * big * Math.exp(-a * 11));
  const left = 1 - a / 0.42;
  if (left > 0)
    for (let k = 0; k < 2; k++) {
      const far = 5 + (o.size * 0.86 - 5) * spent((a + 0.02) * (13 - 4 * k));
      const [x, z] = from(o, far, 0);
      s.sang.claw([x, floorY(x, z) + 7.4 - k * 2, z], o.yaw + side * 0.12, side * 0.5, 13 * big, 17, left, o.seed + k);
    }
  // five furrows across her front, each later the farther it lies
  for (let i = 0; i < 15; i++) {
    const lane = i % 5;
    const u = Math.floor(i / 5) / 2;
    const [r, w] = [o.size * (0.42 + 0.115 * lane), side * (0.62 - 1.24 * u) + 0.1 * dice(o.seed + i, 1)];
    const [x, z] = from(o, r * Math.cos(w), r * Math.sin(w));
    const b = a - 0.03 - 0.05 * u - 0.012 * lane;
    const own = {
      turn: o.yaw - side * 1.1,
      lean: 0.75,
      long: (4 + 2.6 * dice(o.seed + i, 2)) * big,
      slim: 0.8,
      stands,
    };
    crag(s, x, z, b, { ...own, pieces: 3, red: true }, o.seed + i * 37);
    if (i % 2) bloodSpray(s, [x, floorY(x, z) + 0.8, z], b, 5, 9 * big, 0.55, o.seed + i * 9, o.yaw - side * 0.9);
    if (i % 3 === 0) s.hurl(x, z, 0.3, b, 2, 7 * big, 0.8, o.seed + i * 7);
  }
  for (let i = 0; i < 7; i++) {
    const w = side * (0.7 - 0.23 * i);
    const [x, z] = from(o, o.size * 0.7 * Math.cos(w), o.size * 0.7 * Math.sin(w));
    s.dust(x, floorY(x, z) + 0.5 + a, z, 1.4 + a * 3, o.seed + i, 0.15 + a * 0.85, i % 2 ? CLOD : BLOOD_MIST);
  }
};
/** Her fist shuts: what stuck in them comes out as a flower of crystal. */
export const clenchShow: OmenShow = (s, o, a) => {
  camShake(0.03 * Math.exp(-a * 8));
  for (let i = 0; i * 2 < o.path.length; i++) {
    const [x, z] = [o.path[i * 2], o.path[i * 2 + 1]];
    const j = o.seed + i * 31;
    const b = a - 0.04 * dice(j, 1);
    const y = floorY(x, z);
    thorns(s, x, z, b, { r: 0.6, n: 5, long: 7, stands: 0.2, lean: 1 }, j);
    bloodSpray(s, [x, y + 1.6, z], b, 9, 10, 0.65, j);
    if (i % 2 === 0) bloodCrown(s, x, z, b, 0.8, 4.4, j, 2);
    if (b > 0 && b < 0.18) s.air.glow(x, y + 1.8, z, 2.6, ROSE, 0.8 * (1 - b / 0.18));
  }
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
  const y = floorY(x, z);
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
/** The ground breaks where a coffin comes through; when its lid falls, what was shut in with him comes out first. */
export const coffinShow: OmenShow = (s, o, a) => {
  camShake(0.03 * Math.exp(-a * 6));
  stirred(s, o.x, o.z, a, 3.6, 16, o.seed);
  bloodCrown(s, o.x, o.z, a - 0.06, 2.6, 7, o.seed);
  s.sang.spill(o.x, o.z, 4.6, o.seed, a / 8.5);
  const b = a - SUMMON.lids;
  if (b <= 0) return;
  camShake(0.02 * Math.exp(-b * 8));
  const [x, z] = from(o, 2, 0);
  bloodSpray(s, [x, o.y + 4, z], b, 16, 11, 0.7, o.seed + 3, o.yaw);
  for (let i = 0; i < 12; i++) {
    const far = 1 + 6 * spent(b * 2.2) * (0.4 + 0.6 * dice(o.seed + i, 1));
    const [px, pz] = from(o, far, (dice(o.seed + i, 2) - 0.5) * (2 + 3 * b));
    s.dust(px, floorY(px, pz) + 0.7 + 1.6 * dice(o.seed + i, 3), pz, 1.3 + b, o.seed + i, 0.1 + b * 0.55, BLOOD_MIST);
  }
  for (let i = 0; i < 7; i++) {
    const j = o.seed + i * 7;
    const u = (b - 0.05 * i) / 0.9;
    if (u <= 0 || u >= 1) continue;
    const [tx, tz] = from(o, 10 + 6 * dice(j, 1), (dice(j, 2) - 0.5) * 16);
    batFlight(s, [o.x, o.y + 5, o.z], [tx, o.y + 13 + 9 * dice(j, 3), tz], u, 3, 1.5, j, unit((1 - u) * 4));
  }
};
export const splintersShow: OmenShow = (s, o, a) => {
  camShake(0.02 * Math.exp(-a * 8));
  for (const h of [1.5, 4, 6.5]) shards(s, [o.x, o.y + h, o.z], a, 13, 9, 2.4, o.seed + h * 10);
  s.hurl(o.x, o.z, 1, a, 10, 8, 1.1, o.seed);
  bloodCrown(s, o.x, o.z, a, 1.8, 5, o.seed);
};
/** She comes apart into bats, they bite, and gather where she will be. */
export const batsShow: OmenShow = (s, o, a) => {
  const [tx, tz] = o.path;
  const [from, to] = [o.y, floorY(tx, tz)];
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
