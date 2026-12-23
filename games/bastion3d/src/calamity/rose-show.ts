// Roses of blood: the bud that shuts round the widow as she wakes, and the great one that opens under the crowd,
// closes, is staked with her court, and bursts with her as its heart.
import { EVERNIGHT } from '../data/calamity-crimson.ts';
import { dice } from '../fx/dice.ts';
import { camShake } from '../render/camera.ts';
import { ARENA, type Omen } from './arena.ts';
import { batFlight, bloodCrown, bloodSpray, petalStorm, ROSE, shards } from './blood-kit.ts';
import type { Brood } from './brood.ts';
import { from, stirred, unit } from './crags.ts';
import { floorY } from './lens.ts';
import { brokeAt, type OmenShow, spent, TAU } from './show-kit.ts';
import { bursts, handOf, rain } from './vigil-show.ts';

const soft = (u: number): number => unit(u) ** 2 * (3 - 2 * unit(u));
/** A ring of petals: how many, how far from the middle they stand, how long and wide, and how far they lean open. */
interface Ring {
  n: number;
  r: number;
  long: number;
  wide: number;
  turn: number;
}
function ring(s: Brood, o: Omen, w: Ring, grown: number, open: number, heat: number, belly: number): void {
  if (grown <= 0) return;
  for (let i = 0; i < w.n; i++) {
    const j = o.seed + i * 7 + w.n;
    const turn = ((i + 0.16 * dice(j, 1)) / w.n) * TAU + w.turn;
    const [x, z] = [o.x + Math.sin(turn) * w.r, o.z + Math.cos(turn) * w.r];
    const long = w.long * (0.92 + 0.16 * dice(j, 2)) * grown;
    const lean = open + 0.07 * (dice(j, 3) - 0.5);
    const y = floorY(x, z) - 0.5 - w.long * 0.12 * (1 - grown) - 2 * unit(-open * 3);
    s.sang.solid.petal(
      [x, y, z],
      turn + Math.PI,
      lean,
      long,
      w.wide * grown,
      heat,
      0.1 * (dice(j, 4) - 0.5),
      belly * grown,
    );
  }
}
/** Light through the seams of a closed bud. */
function leaks(s: Brood, o: Omen, r: number, high: number, k: number, now: number): void {
  if (k <= 0) return;
  for (let i = 0; i < 6; i++) {
    const turn = (i / 6) * TAU + 0.4;
    const h = high * (0.2 + 0.6 * dice(o.seed + i, 1));
    const at = [o.x + Math.sin(turn) * r, o.y + h, o.z + Math.cos(turn) * r] as const;
    s.air.glow(...at, 2.4 + 1.2 * k, ROSE, 0.55 * k * (0.75 + 0.25 * Math.sin(now * 23 + i * 2)));
  }
}
/** Seconds after she begins to wake: when the bud is shut, and when it goes to pieces (the first blow of Unfurl). */
const [SHUT, SPLIT] = [1.35, 3.1] as const;
export const budShow: OmenShow = (s, o, a) => {
  const broke = brokeAt(o, a);
  const wilt = broke >= 0 ? 1 - unit(broke * 1.4) : 1;
  s.sang.spill(o.x, o.z, 9, o.seed, 0.02 + 0.6 * unit(a / 9));
  // it stands until the very frame in which its petals fly
  const flown = ARENA.omens.some((k) => k.kind === 'unfurl' && k.at > o.at && k.at <= o.at + a);
  if (flown || a >= SPLIT + 0.25 || wilt <= 0) return;
  camShake(0.012 * unit((a - SHUT) / (SPLIT - SHUT)) ** 2);
  if (a < 0.6) stirred(s, o.x, o.z, a - 0.1, 5, 18, o.seed);
  const strain = unit((a - SHUT - 0.2) / (SPLIT - SHUT - 0.2));
  const heat = 0.35 + 1.7 * strain ** 2;
  // the outer ring is up first and shuts last
  const inner = { n: 6, r: 5.4, long: 30, wide: 11, turn: 0.5 };
  const outer = { n: 7, r: 7.4, long: 26, wide: 12, turn: 0 };
  const swell = 0.09 * strain * Math.sin(a * 9) ** 2;
  ring(
    s,
    o,
    inner,
    spent(unit((a - 0.12) / 0.8) * 4) * wilt,
    0.7 * (1 - soft((a - 0.35) / 0.8)) - 0.34 + swell,
    heat,
    4.4,
  );
  ring(s, o, outer, spent(unit(a / 0.8) * 4) * wilt, 1.05 * (1 - soft((a - 0.5) / 0.85)) - 0.4 + swell, heat, 5);
  leaks(s, o, 5.6, 22, strain * wilt, a);
  // blood is drawn in from all round while it is shut
  for (let i = 0; i < 26; i++) {
    const own = a * 0.9 + dice(o.seed + i, 1);
    const k = o.seed + i * 5 + Math.floor(own) * 77;
    const u = own % 1;
    const [turn, r] = [dice(k, 2) * TAU, 7 + 13 * (1 - u * u)];
    const [x, z] = [o.x + Math.sin(turn) * r, o.z + Math.cos(turn) * r];
    if (a > 0.7)
      s.sang.blood.gob(
        x,
        floorY(x, z) + 0.4 + 5 * u * u,
        z,
        -Math.sin(turn) * 14,
        5,
        -Math.cos(turn) * 14,
        0.7 * unit(u * 4),
        0.9,
      );
  }
  // the umbrella goes to pieces inside it
  shards(s, [o.x, o.y + 19, o.z], a - 1.3, 16, 7, 1.8, o.seed);
};
export const unfurlShow: OmenShow = (s, o, a) => {
  camShake(0.09 * Math.exp(-a * 5));
  const p = [o.x, o.y + 3, o.z] as const;
  petalStorm(s, p, a, { n: 44, r: 5, high: 20, long: 7.5, speed: 30 }, o.seed);
  bloodCrown(s, o.x, o.z, a, 5, 13, o.seed, 9);
  bloodCrown(s, o.x, o.z, a - 0.06, 8, 7, o.seed + 5, 10);
  for (const h of [5, 13]) {
    bloodSpray(s, [o.x, o.y + h, o.z], a, 34, 20, 1.05, o.seed + h * 7);
    shards(s, [o.x, o.y + h, o.z], a, 16, 18, 2.6, o.seed + h * 3);
  }
  stirred(s, o.x, o.z, a, 6, 16, o.seed);
  scatterBats(s, o, a, 80);
};
/** Bats out of the middle in all directions. */
function scatterBats(s: Brood, o: Omen, a: number, n: number): void {
  for (let i = 0; i < n; i++) {
    const j = o.seed + i * 5;
    const [turn, far] = [dice(j, 1) * TAU, 18 + 18 * dice(j, 2)];
    const u = (a - 0.1 * dice(j, 3)) / (1 + 0.5 * dice(j, 4));
    if (u <= 0 || u >= 1) continue;
    const to = [o.x + Math.sin(turn) * far, o.y + 12 + 22 * dice(j, 5), o.z + Math.cos(turn) * far] as const;
    batFlight(s, [o.x, o.y + 8, o.z], to, u, 4, 2, j, unit((1 - u) * 3));
  }
}
/** Two rings of the great rose: they stand up round the crowd like a bowl, and slam shut over it. */
const RINGS: readonly Ring[] = [
  { n: 9, r: 11.8, long: 22, wide: 12, turn: 0 },
  { n: 8, r: 9.8, long: 19, wide: 11, turn: 0.36 },
];
const E = EVERNIGHT;
export const roseShow: OmenShow = (s, o, a) => {
  const broke = brokeAt(o, a);
  const cut = broke >= 0 && a - broke < E.snap;
  const t = cut ? a - broke : a;
  const wilt = cut ? 1 - unit(broke * 2) : 1;
  const shut = unit((t - E.snap - 0.04) / (E.shuts - E.snap - 0.04)) ** 2;
  const strain = unit((t - E.shuts) / (E.bursts - E.shuts));
  if (t < E.bursts) {
    s.sang.gloom(o.x, o.z, o.size, unit(a * 2.5) * wilt * (1 - shut));
    for (const [k, w] of RINGS.entries()) {
      const grown = spent(unit((t - 0.1 - 0.14 * k) / 0.9) * 4) * wilt;
      const open = 0.05 + (0.62 - 0.18 * k) * soft((t - 0.25 - 0.12 * k) / 0.9);
      const lean = open + (-0.56 + 0.04 * k - open) * shut + 0.05 * strain * Math.sin(t * 38 + k);
      ring(s, o, w, grown, lean, 0.25 + 0.5 * shut + 1.3 * strain ** 2, 1.5 + 3.5 * shut);
    }
  }
  if (!cut && t < E.stakes) risenDrops(s, o, a);
  stake(s, o, a, t, cut, broke);
  if (cut) return;
  if (a > E.snap && a < E.snap + 0.12) s.air.glow(...handOf(o, 0), 3, ROSE, 1.3);
  closed(s, o, a - E.shuts);
  if (a < E.bursts) leaks(s, o, 7, 14, strain, a);
  burst(s, o, a - E.bursts);
};
function risenDrops(s: Brood, o: Omen, a: number): void {
  for (let i = 0; i < 60; i++) {
    const own = a * 0.8 + dice(o.seed + i, 1);
    const k = o.seed + i * 3 + Math.floor(own) * 91;
    const u = own % 1;
    const [turn, r] = [dice(k, 2) * TAU + u, o.size * Math.sqrt(dice(k, 3)) * (1 - 0.6 * u)];
    const [x, z] = [o.x + Math.sin(turn) * r, o.z + Math.cos(turn) * r];
    if (a > 0.3)
      s.sang.blood.gob(x, floorY(x, z) + 30 * u * u, z, 0, 40 * u, 0, 0.7 * unit(u * 5) * (0.4 + dice(k, 4)), 0.9);
  }
}
/** The court overhead, and its fall into the bud. */
function stake(s: Brood, o: Omen, a: number, t: number, cut: boolean, broke: number): void {
  const made = soft((t - 0.5) / 1);
  const u = unit((t - E.shuts - 0.18) / (E.stakes - E.shuts - 0.18));
  const tip = o.y + 23 + 0.3 * Math.sin(a * 2) * (1 - u) - 24.5 * u ** 3;
  const gone = cut ? unit(broke * 1.6) : unit((a - E.bursts) / 0.3);
  s.sang.hung.put(o.x, tip, o.z, o.yaw, made, gone, 0.15 + 1.2 * unit((t - E.stakes) / (E.bursts - E.stakes)));
  const b = cut ? -1 : a - E.stakes;
  if (b <= 0) return;
  camShake(0.09 * Math.exp(-b * 7));
  stirred(s, o.x, o.z, b, 6, 20, o.seed);
  bloodCrown(s, o.x, o.z, b, 6, 8, o.seed, 6);
  for (const h of [3, 7]) shards(s, [o.x, o.y + h, o.z], b, 14, 14, 2.4, o.seed + h * 7);
  for (let i = 0; i < 6; i++) {
    const [x, z] = from(o, 5 * Math.cos(i), 5 * Math.sin(i));
    bloodSpray(s, [x, floorY(x, z) + 2, z], b, 9, 15, 0.9, o.seed + i * 13, o.yaw - i);
  }
}
function closed(s: Brood, o: Omen, b: number): void {
  if (b <= 0) return;
  camShake(0.06 * Math.exp(-b * 9));
  bloodCrown(s, o.x, o.z, b, 5, 5, o.seed + 2, 3);
  for (let i = 0; i < 12; i++) {
    const turn = (i / 12) * TAU;
    const [x, z] = [o.x + Math.sin(turn) * 5, o.z + Math.cos(turn) * 5];
    s.hurl(x, z, 0.5, b, 2, 9, 1.2, o.seed + i * 5);
  }
}
function burst(s: Brood, o: Omen, b: number): void {
  if (b <= 0) return;
  bursts(s, o, b, s.sang.hung.tall, 1.35);
  petalStorm(s, [o.x, o.y + 1, o.z], b, { n: 48, r: 6, high: 15, long: 7, speed: 34 }, o.seed);
  scatterBats(s, o, b, 90);
  s.sang.spill(o.x, o.z, 16, o.seed, b / 6.5);
  rain(s, o, b - 0.1, 3.4);
}
