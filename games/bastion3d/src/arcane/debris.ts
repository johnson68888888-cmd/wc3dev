// What a great blow does to the ground: stone thrown up out of it and glowing cracks that run out from its middle.
import { dice } from '../fx/dice.ts';
import { groundY } from '../world/heights.ts';
import type { Loom } from './loom.ts';
import { easedTo, type HUES, type SignShow } from './spells.ts';

const FULL9 = Math.PI * 2;
const STEPS = 5;
type S = Parameters<SignShow>[1];
/** Stone thrown up out of the ground: `n` lumps, `fast` m/s. */
export function rubble(l: Loom, s: S, n: number, fast: number, size: number, a: number, heat: number): void {
  if (a > 2) return;
  for (let k = 0; k < n; k++) {
    const turn = dice(k + s.seed, 721) * FULL9;
    const v = fast * (0.35 + 0.65 * dice(k + s.seed, 722));
    const up = fast * (0.5 + 0.7 * dice(k + s.seed, 723));
    const t = Math.min(a, (2 * up) / 20);
    const w = size * (0.4 + 0.9 * dice(k + s.seed, 724)) * (1 - easedTo(a, 1.5, 2));
    const [x, z] = [s.x + Math.cos(turn) * v * t, s.z + Math.sin(turn) * v * t];
    l.storm.fire.rock.push(
      x,
      groundY(x, z) + 0.05 + up * t - 10 * t * t,
      z,
      w,
      w * 0.7,
      w * 0.9,
      turn,
      t * 7,
      k,
      heat * (1 - a * 0.6),
    );
  }
}
/** Cracks running out from the middle to `r` metres, forked here and there. */
export function rends(
  l: Loom,
  s: S,
  n: number,
  r: number,
  tint: (typeof HUES)[keyof typeof HUES],
  a: number,
  lasts: number,
): void {
  if (a > lasts) return;
  const heat = 1 - easedTo(a, lasts * 0.35, lasts);
  for (let k = 0; k < n; k++) {
    let turn = ((k + 0.6 * dice(k + s.seed, 731)) / n) * FULL9;
    let was = [s.x + Math.cos(turn) * 0.4, s.z + Math.sin(turn) * 0.4];
    const long = r * (0.55 + 0.55 * dice(k + s.seed, 734));
    for (let j = 1; j <= STEPS; j++) {
      const roll = dice(k * 5 + j + s.seed, 733) - 0.5;
      turn += roll * 0.34;
      const out = (long * j) / STEPS;
      const to = [s.x + Math.cos(turn) * out, s.z + Math.sin(turn) * out];
      const wide = 1.2 * (1 - (j - 1) / STEPS) + 0.2;
      if (a > (j - 1) * 0.025) l.crack(was, to, wide, tint, heat, s.seed + k * 5 + j);
      if (Math.abs(roll) > 0.3 && a > j * 0.03) {
        const fork = turn - Math.sign(roll) * 0.8;
        const end = [to[0] + Math.cos(fork) * r * 0.16, to[1] + Math.sin(fork) * r * 0.16];
        l.crack(to, end, wide * 0.6, tint, heat * 0.8, s.seed + k * 9 + j);
      }
      was = to;
    }
  }
}
