// Where a missile ends.

import type { Tint } from '../fx/fire-stage.ts';
import { groundY } from '../world/heights.ts';
import type { ShotKind } from './realm.ts';
import { flash, HUES, iceburst, jar, type SignShow, starburst } from './spells.ts';

const stars =
  (tint: Tint, n: number, fast: number, big: number): SignShow =>
  (l, s, a) => {
    if (a > 0.8) return;
    const p = [s.x, s.y, s.z];
    l.glint(p, 2.4 * big, tint, 1.6 * flash(a, 0.25));
    starburst(l, p, n, fast, 0.42 * big, tint, a, s.seed, 0.7, 8);
    if (s.size > 1.2) l.storm.ring(s.x, groundY(s.x, s.z), s.z, s.size, tint, s.seed, a / 0.35);
  };
const flames =
  (big: number): SignShow =>
  (l, s, a) => {
    if (a > 0.9) return;
    const y = groundY(s.x, s.z);
    l.storm.glow(s.x, s.y, s.z, 2.6 * big, HUES.fire, 1.1 * flash(a, 0.22));
    l.storm.fire.flame(s.x, y, s.z, 1.7 * big * Math.sin(Math.PI * Math.min(1, a / 0.55) ** 0.5), 1.3 * big, s.seed, 1);
    if (big > 1.5) l.storm.ring(s.x, y, s.z, s.size, HUES.fire, s.seed, a / 0.35);
    if (a < 0.04) l.storm.fire.field.ring(s.x, s.z, 0, 0.6 * big, 0.8, 0.2);
    starburst(l, [s.x, s.y, s.z], 10 * big, 7 + big * 2, 0.3, HUES.fire, a, s.seed, 0.7, 10);
  };
const ices =
  (n: number, size: number): SignShow =>
  (l, s, a) => {
    iceburst(l, [s.x, s.y, s.z], n, 6, size, a, s.seed, 0.9);
    l.glint([s.x, s.y, s.z], 1.8, HUES.frost, 1.2 * flash(a, 0.2));
    if (a < 0.9) l.storm.dust(s.x, s.y, s.z, 1.4 + a, s.seed, a / 0.9, [0.45, 0.55, 0.65]);
  };
const HITS: Record<ShotKind, SignShow> = {
  star: stars(HUES.star, 20, 9, 1),
  chaser: (l, s, a) => {
    jar(a, 0.02, 0.15);
    stars(HUES.star, 30, 12, 1.4)(l, s, a);
    stars(HUES.arcane, 12, 7, 1.2)(l, { ...s, seed: s.seed + 9, size: 1 }, a);
  },
  page: stars(HUES.arcane, 7, 6, 0.7),
  feather: flames(1),
  cone: ices(7, 0.4),
  thread: stars(HUES.pale, 5, 5, 0.6),
  ember: flames(0.8),
  icicle: ices(5, 0.3),
  arrow: stars(HUES.arcane, 6, 6, 0.6),
  boulder: (l, s, a) => {
    if (a > 0.7) return;
    l.storm.dust(s.x, s.y, s.z, 1.6 + a * 2, s.seed, a / 0.7);
  },
  fireball: flames(2),
  shard: ices(10, 0.5),
};
export const HIT_SIGNS: Readonly<Record<string, SignShow>> = Object.fromEntries(
  Object.entries(HITS).map(([kind, show]) => [`hit-${kind}`, show]),
);
