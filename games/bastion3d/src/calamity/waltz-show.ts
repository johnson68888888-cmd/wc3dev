// The floor of the waltz and what hangs over it while time stands; and the encore: all the white lines open at once,
// and where she danced there lies a rose.
import { type Floor, tipAt, WALTZ } from '../data/calamity-waltz.ts';
import { dice } from '../fx/dice.ts';
import { camShake } from '../render/camera.ts';
import type { Omen } from './arena.ts';
import { bloodCrown, bloodSpray, mist, petalStorm, shards } from './blood-kit.ts';
import type { Brood } from './brood.ts';
import { unit } from './crags.ts';
import { floorY } from './lens.ts';
import { brokeAt, type OmenShow, spent, TAU } from './show-kit.ts';
import { hushed, slit } from './waltz-view.ts';

const W = WALTZ;
export const waltzShow: OmenShow = (s, o, a) => {
  const t = a + W.lays;
  const broke = brokeAt(o, a);
  const wilt = broke >= 0 ? 1 - unit(broke * 3) : 1;
  if (wilt <= 0 || t > W.runs) return;
  s.sang.gloom(o.x, o.z, o.size, unit(a * 4) * wilt * (t < W.stops ? 1 : 0.55));
  s.sang.spill(o.x, o.z, o.size * 0.5, o.seed, 0.03 + 0.1 * unit(a));
  const slow = hushed(t);
  drops(s, o, t, slow, wilt);
  falling(s, o, t, slow, wilt);
};
/** Beads that were rising to her hand when time stopped. */
function drops(s: Brood, o: Omen, t: number, slow: number, left: number): void {
  for (let i = 0; i < 130; i++) {
    const j = o.seed + i * 3;
    const own = slow - W.lays - 0.6 * dice(j, 1);
    if (own <= 0) continue;
    const [turn, r] = [dice(j, 2) * TAU, o.size * Math.sqrt(dice(j, 3))];
    const [x, z] = [o.x + Math.sin(turn) * r, o.z + Math.cos(turn) * r];
    const y = floorY(x, z) + (6 + 12 * dice(j, 4)) * own;
    const size = (0.25 + 0.5 * dice(j, 5) ** 2) * unit(own * 6) * left;
    s.sang.blood.gob(x, y, z, 0, t < W.stops ? 9 : 0.6, 0, size, 0.9);
  }
}
/** Petals that were falling. */
function falling(s: Brood, o: Omen, t: number, slow: number, left: number): void {
  for (let i = 0; i < 84; i++) {
    const j = o.seed + i * 11;
    const own = slow - W.lays + 0.2;
    const [turn, r] = [dice(j, 1) * TAU + own * 0.4, o.size * Math.sqrt(dice(j, 2))];
    const [x, z] = [o.x + Math.sin(turn) * r, o.z + Math.cos(turn) * r];
    const y = floorY(x, z) + 7 + 17 * dice(j, 3) - 6 * own + 0.4 * Math.sin(own * 5 + i);
    const long = (1.5 + 1.2 * dice(j, 4)) * unit((t - W.lays) * 3) * left;
    s.sang.solid.petal([x, Math.max(floorY(x, z) + 0.2, y), z], turn * 3, own * 3.4 + i, long, long, 0.25, own * 2 + i);
  }
}
/** Petals laid out on the ground from the middle outwards. */
const RINGS = [
  { n: 5, r: 1.5, long: 9, open: 0.75, wait: 0 },
  { n: 8, r: 5, long: 11.5, open: 1.12, wait: 0.04 },
  { n: 11, r: 10.5, long: 13, open: 1.36, wait: 0.08 },
  { n: 15, r: 16.5, long: 13.5, open: 1.42, wait: 0.12 },
] as const;
function blossom(s: Brood, o: Omen, a: number): void {
  for (const [k, w] of RINGS.entries()) {
    const b = a - w.wait;
    const grown = spent(unit(b / 0.3) * 4) * (1 - unit((b - 1.3) / 0.7));
    if (b <= 0 || grown <= 0) continue;
    for (let i = 0; i < w.n; i++) {
      const turn = ((i + 0.5 * (k % 2)) / w.n) * TAU + k * 0.4;
      const [x, z] = [o.x + Math.sin(turn) * w.r, o.z + Math.cos(turn) * w.r];
      const open = w.open * (0.35 + 0.65 * spent(b * 6));
      const p = [x, floorY(x, z) + 1.3 - 0.1 * k, z] as const;
      s.sang.solid.petal(
        p,
        turn + Math.PI,
        open,
        w.long * grown,
        w.long * 0.85 * grown,
        0.9 * Math.exp(-b * 3) + 0.15,
        0,
        1.2,
      );
    }
  }
}
/** The ribbon goes to pieces where it hangs. */
function frays(s: Brood, f: Floor, a: number, seed: number): void {
  const b = a - 0.04;
  if (b <= 0 || b > 1.3) return;
  for (let i = 0; i < 64; i++) {
    const j = seed + i * 7;
    const [px, high, pz] = tipAt(f, 1 + ((W.ends - 1) * (i + dice(j, 1))) / 64);
    const turn = dice(j, 2) * TAU;
    const [x, z] = [px + Math.sin(turn) * 9 * spent(b * 2), pz + Math.cos(turn) * 9 * spent(b * 2)];
    const y = Math.max(floorY(x, z) + 0.2, floorY(px, pz) + high + 4 * b - 9 * b * b);
    const long = (1.6 + 1.6 * dice(j, 3)) * unit((1.3 - b) * 2.5);
    s.sang.solid.petal([x, y, z], turn, b * 6 + i, long, long, 0.8 * Math.exp(-b * 3), i);
  }
}
/** `path`: where she came from, and where each of them stood. */
export const encoreShow: OmenShow = (s, o, a) => {
  camShake(0.1 * Math.exp(-a * 6));
  const [fx, fz] = o.path;
  const n = Math.min(60, o.path.length / 2 - 1);
  for (let i = 0; i < n; i++) {
    const [x, z] = [o.path[i * 2 + 2], o.path[i * 2 + 3]];
    const p = [x, floorY(x, z) + 3.2, z] as const;
    const flash = 1 - a / 0.13;
    if (flash > 0) slit(s, { kind: 'man' }, x, z, i, 1.3 + a * 9, 3 * flash);
    petalStorm(s, p, a, { n: n > 30 ? 2 : 5, r: 0.6, high: 2.5, long: 3.4, speed: 13 }, o.seed + i * 13);
    bloodSpray(s, p, a, 9, 14, 0.8, o.seed + i * 17);
    if (i % 2) shards(s, p, a, 4, 12, 1.7, o.seed + i * 29);
    else bloodCrown(s, x, z, a, 1.3, 6 + 3 * dice(i, 2), o.seed + i, 2.5);
  }
  frays(s, { x: o.x, z: o.z, fx, fz }, a, o.seed);
  blossom(s, o, a);
  mist(s, [o.x, o.y + 2, o.z], a, 16, o.size * 1.3, 2.6, o.seed);
  s.sang.spill(o.x, o.z, o.size * 0.95, o.seed, 0.05 + a / 6.5);
};
