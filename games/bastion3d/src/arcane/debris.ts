// What a great blow does to the ground: stone thrown up out of it and glowing cracks that run out from its middle.
import { dice } from '../fx/dice.ts';
import { groundY } from '../world/heights.ts';
import type { Loom } from './loom.ts';
import { easedTo, type HUES, type SignShow } from './spells.ts';

const FULL9 = Math.PI * 2;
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
/** Cracks running out from the middle to `r` metres, forked once. */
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
    for (let j = 1; j <= 3; j++) {
      const out = (r * j * (0.75 + 0.35 * dice(k * 5 + j + s.seed, 732))) / 3;
      turn += (dice(k * 5 + j + s.seed, 733) - 0.5) * 0.5;
      const to = [s.x + Math.cos(turn) * out, s.z + Math.sin(turn) * out];
      if (a > (j - 1) * 0.04) l.crack(was, to, 1.15 - j * 0.25, tint, heat, s.seed + k * 5 + j);
      was = to;
    }
  }
}
