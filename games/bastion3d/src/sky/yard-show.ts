// The fence's lines, the stones that fly at the dome, and the dome's end.
import { dice } from '../fx/dice.ts';
import { groundY } from '../world/heights.ts';
import type { Tempest } from './storm.ts';
import { BLUE, ends, fade, type Show } from './tones.ts';
import { crawl, PALE, voltArc } from './volt.ts';
import { FENCE, lineAt, stoneAt, YARD } from './yard.ts';

type P3 = readonly [number, number, number];
interface Post {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}
/** A line between two posts and how much current it carries, 0..1. */
export type FenceLine = readonly [Post, Post, number];
/** Three lines of current between every two posts, sagging and jumping. */
export function drawFence(s: Tempest, lines: readonly FenceLine[]): void {
  for (const [k, [p, q, on]] of lines.entries()) {
    if (on < 0.05) continue;
    const high = FENCE.high;
    voltArc([p.x, p.y + high, p.z], [q.x, q.y + high, q.z], s.time, k * 31, 1.1, on);
    for (let j = 0; j < 2; j++) {
      const [lo, hi] = [lineAt(0) + j * 1.5, lineAt(0.5) + j * 1.5];
      const m: P3 = [(p.x + q.x) / 2, groundY((p.x + q.x) / 2, (p.z + q.z) / 2) + hi, (p.z + q.z) / 2];
      voltArc([p.x, p.y + lo, p.z], m, s.time, k * 31 + j * 7 + 3, 0.65, on * 0.9);
      voltArc(m, [q.x, q.y + lo, q.z], s.time, k * 31 + j * 7 + 5, 0.65, on * 0.9);
    }
    const n = 7;
    for (let i = 1; i < n; i++)
      s.fire.field.ring(p.x + ((q.x - p.x) * i) / n, p.z + ((q.z - p.z) * i) / n, 0, 0.9, 0.35 * on, 0, 0.3, 0.3);
  }
}
export function drawStones(s: Tempest, lag: number): void {
  for (const stone of YARD.stones) {
    const [x, y, z] = stoneAt(stone, lag);
    const spin = s.time * 5 + stone.seed;
    s.fire.rock.push(x, y, z, 0.95, 0.95, 0.95, stone.seed, spin, spin * 0.6, 0.9);
    s.fire.smoke(x + 0.6, y + 0.2, z, 1.1, stone.seed, 0.35);
  }
}
export const shock: Show = (s, n, a) => {
  const [from, to] = ends(n);
  voltArc(from, to, s.time, n.seed, 0.7, fade(a, 0.3));
  crawl(to[0], to[1], to[2], 0.7, s.time, n.seed, 7, fade(a, 0.35), PALE);
  s.glow(...to, 2.2, BLUE, 1.2 * fade(a, 0.15));
};
/** The dome gives way: splinters of light thrown off its skin, one hard front along the ground. */
export const burst: Show = (s, n, a) => {
  const [x, y, z] = n.path;
  s.glow(n.x, n.y, n.z, 10, BLUE, 1.6 * fade(a, 0.3));
  s.ring(x, y, z, n.size * (0.9 + a * 0.9), BLUE, n.seed, a / 0.5);
  for (let i = 0; i < 90; i++) {
    const [t, u] = [i * 2.4, dice(i + n.seed, 61)];
    const r = n.size * (1 + a * (0.25 + 0.5 * dice(i, 62)));
    const flat = Math.sqrt(1 - u * u);
    const h = Math.max(0.05, u * r - 3.2 * a * a);
    s.glow(
      x + Math.cos(t) * flat * r,
      y + h,
      z + Math.sin(t) * flat * r,
      0.35 + 0.4 * dice(i, 63),
      BLUE,
      1.3 * fade(a, 0.8 + 0.6 * dice(i, 64)),
    );
  }
};
