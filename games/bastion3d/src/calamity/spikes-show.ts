// The condemned ground: three steel spikes round a crowd, red sinews that grow between them, and the jerk that shuts
// the triangle like a fist.
import { SPIKES } from '../data/calamity-engine.ts';
import { dice } from '../fx/dice.ts';
import { camShake } from '../render/camera.ts';
import { crustPlate } from '../sky/slab.ts';
import type { Omen } from './arena.ts';
import type { Point } from './blood-solids.ts';
import { type Brood, CLOD, OFFAL } from './brood.ts';
import { coronaRing, unit } from './crags.ts';
import { spikeSpots } from './engine-acts.ts';
import { sparksOf } from './engine-show.ts';
import { floorY } from './lens.ts';
import { brokeAt, dustWall, type OmenShow, plates } from './show-kit.ts';

/** Metres a spike is long, how deep it stands, and how it leans outwards. */
const [LONG, DEEP, LEANS] = [10.5, 2.4, 0.2];
/** Seconds after the throw at which the sinews start out, and how long they take to the next spike. */
const [SPROUT, GROW] = [0.24, 0.16];
const mix3 = (a: Point, b: Point, u: number): Point => [
  a[0] + (b[0] - a[0]) * u,
  a[1] + (b[1] - a[1]) * u,
  a[2] + (b[2] - a[2]) * u,
];
interface Stake {
  middle: Point;
  way: Point;
  head: Point;
}
/** Spike `i` as it stands; `drawn` 0..1: how far it has been pulled in, `sunk` metres it is gone. */
function stakeAt(o: Omen, [x, z]: readonly [number, number], i: number, drawn: number, sunk: number): Stake {
  const [dx, dz] = [(x - o.x) / SPIKES.r, (z - o.z) / SPIKES.r];
  const lean = LEANS * (1 + 0.4 * dice(o.seed + i, 1)) - 1.25 * drawn;
  const up: Point = [dx * Math.sin(lean), Math.cos(lean), dz * Math.sin(lean)];
  const near = 1 - 0.42 * drawn;
  const foot: Point = [o.x + dx * SPIKES.r * near, floorY(x, z) - sunk, o.z + dz * SPIKES.r * near];
  const off = LONG / 2 - DEEP;
  return {
    middle: [foot[0] + up[0] * off, foot[1] + up[1] * off, foot[2] + up[2] * off],
    way: [-up[0], -up[1], -up[2]],
    head: [foot[0] + up[0] * (off + 3.6), foot[1] + up[1] * (off + 3.6), foot[2] + up[2] * (off + 3.6)],
  };
}
function lands(s: Brood, o: Omen, [x, z]: readonly [number, number], b: number, i: number): void {
  if (b <= 0) return;
  const y = floorY(x, z);
  camShake(0.045 * Math.exp(-b * 12));
  s.hole(x, y, z, 1.1, o.seed + i, b / 5);
  plates(s, x, z, 1.7, b, 8, 1.7, o.seed + i * 40);
  dustWall(s, x, z, 1, 3.2, b, 12, 1, o.seed + i * 17);
  s.hurl(x, z, 0.6, b, 6, 10, 1, o.seed + i * 23);
  sparksOf(s, [x, y + 0.6, z], b, { n: 9, speed: 13 }, o.seed + i * 29);
}
/** Two cords a side, thrown from spike to spike; taut and trembling before the jerk. */
function bind(s: Brood, o: Omen, stakes: readonly Stake[], a: number, gap: number): void {
  const grown = unit((a - SPROUT) / GROW);
  if (grown <= 0) return;
  const pull = unit((a - SPROUT - GROW) / Math.max(0.05, gap - SPROUT - GROW));
  for (const [i, stake] of stakes.entries()) {
    const next = stakes[(i + 1) % 3];
    for (const [k, h] of [0.98, 0.55, 0.2].entries()) {
      const [p, q] = [mix3(stake.middle, stake.head, h * 1.5 - 0.6), mix3(next.middle, next.head, h * 1.5 - 0.6)];
      const shiver = 0.13 * pull * Math.sin(a * 71 + i * 2 + k);
      const far = mix3(p, q, grown);
      // slack at first: it hangs in the middle
      const sag = (1 - pull) * 1.3 * grown;
      const mid = mix3(p, far, 0.5);
      const low: Point = [mid[0] + shiver, mid[1] - sag, mid[2] + shiver];
      const wide = 0.62 - 0.12 * k - 0.16 * pull;
      s.iron.cord(p, low, wide, pull, o.seed + i * 3 + k);
      s.iron.cord(low, far, wide, pull, o.seed + i * 3 + k + 9);
    }
  }
}
export const spikesShow: OmenShow = (s, o, now) => {
  const [fx, fy, fz, gap] = o.path;
  const cut = brokeAt(o, now);
  const a = cut >= 0 ? now - cut : now;
  const over = cut >= 0 ? cut : Math.max(0, now - gap);
  const sunk = 13 * unit((over - (cut >= 0 ? 0.3 : 1.9)) / 1.1) ** 2;
  if (sunk >= 13) return;
  // the jerk: tight in a twentieth of a second
  const drawn = cut >= 0 ? 0 : unit((now - gap + 0.05) / 0.09) ** 2;
  const spots = spikeSpots(o.x, o.z, o.yaw);
  const stakes = spots.map((p, i) => stakeAt(o, p, i, drawn, sunk));
  for (const [i, { middle, way }] of stakes.entries()) {
    const lies = SPIKES.flight + i * 0.035;
    const u = unit(a / lies);
    const heat = 0.3 * Math.exp(-a * 5) + 0.22 * drawn * Math.exp(-over * 3);
    if (u < 1) {
      const at = mix3([fx, fy, fz], middle, u);
      const fly: Point = [middle[0] - fx, middle[1] - fy - 2, middle[2] - fz];
      s.iron.spike(at, fly, LONG, a * 9 + i, 0.3);
      s.iron.streak([fx, fy, fz], at, 0.9, [0.35, 0.6, 1], i);
      continue;
    }
    const b = now - lies;
    const shiver = 0.05 * Math.exp(-b * 9) * Math.sin(b * 85);
    s.iron.spike(middle, [way[0] + shiver, way[1], way[2]], LONG, i * 2, heat);
    lands(s, o, spots[i], b, i);
  }
  if (cut < 0 && now < gap + 0.03) bind(s, o, stakes, a, gap);
};
/** The triangle shut: its edges stand up and fall inwards, and what was in it goes up. */
export const nooseShow: OmenShow = (s, o, a) => {
  camShake(0.1 * Math.exp(-a * 9));
  const spots = spikeSpots(o.x, o.z, o.yaw);
  for (let i = 0; i < 24; i++) {
    const [p, q] = [spots[Math.floor(i / 8)], spots[(Math.floor(i / 8) + 1) % 3]];
    const u = ((i % 8) + 0.5) / 8;
    const j = o.seed + i * 3;
    const [x, z] = [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u];
    const inwards = Math.atan2(o.z - z, o.x - x);
    const k = 0.72 - 0.2 * unit(a * 6);
    const [px, pz] = [o.x + (x - o.x) * k, o.z + (z - o.z) * k];
    crustPlate(s.air, px, pz, inwards, a, 3 + 1.6 * dice(j, 1), j, 0.1, 0.8);
    if (a < 1.4) s.dust(px, floorY(px, pz) + 1 + a * 2.6, pz, 1.8 + a * 2.6, j, 0.05 + a * 0.62, i % 5 ? CLOD : OFFAL);
  }
  if (a < 0.1) s.air.fire.field.ring(o.x, o.z, 0, 3.6, 0, 1, 0.9, 0.9);
  coronaRing(s, o.x, o.z, a - 0.03, { r: 1.7, high: 7.5, out: 1.2 }, o.seed);
  s.hurl(o.x, o.z, 1.2, a, 18, 17, 1.9, o.seed);
  sparksOf(s, [o.x, o.y + 1.5, o.z], a, { n: 30, speed: 18, up: 1.1 }, o.seed);
  // the sinews snap and whip away
  for (let i = 0; i < 9; i++) {
    if (a > 0.5) break;
    const turn = (i / 9) * Math.PI * 2 + o.seed;
    const r = 2 + 14 * a;
    const at: Point = [o.x + Math.sin(turn) * r, o.y + 4 + 9 * a - 26 * a * a, o.z + Math.cos(turn) * r];
    const c = a * 19 + i;
    const end: Point = [at[0] + Math.cos(c) * 1.8, at[1] + Math.sin(c) * 1.8, at[2] + Math.cos(c + 1) * 1.8];
    s.iron.cord(at, end, 0.42 * (1 - a * 1.8), 0.4, i);
  }
};
