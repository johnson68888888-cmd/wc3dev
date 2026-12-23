// Plates of the world's crust, Tripo's, heaved up on edge: they stand, topple outwards, and go under.
import { dice } from '../fx/dice.ts';
import { groundY } from '../world/heights.ts';
import { way } from './aura-kit.ts';
import type { Tempest } from './storm.ts';

/** At (x, z), its broad side towards `turn` (radians from +x to +z), `a` seconds old; `stands` until it topples. */
export function crustPlate(
  s: Tempest,
  x: number,
  z: number,
  turn: number,
  a: number,
  size: number,
  seed: number,
  stands: number,
  heat = 0.9,
): void {
  if (a <= 0 || a > stands + 1.9) return;
  const up = 1 - Math.exp(-a * 15);
  const hop = 0.35 * size * Math.sin(Math.PI * way(a, 0, 0.32));
  const fall = way(a, stands, stands + 0.34) ** 2;
  const tip = 0.12 + 0.3 * dice(seed, 1) + (1.25 - 0.2 * dice(seed, 2)) * fall;
  const [c, d] = [Math.cos(turn), Math.sin(turn)];
  const [sn, cs] = [Math.sin(tip), Math.cos(tip)];
  const top = [c * sn, cs, d * sn];
  const face = [c * cs, -sn, d * cs];
  const under = size * (0.55 * (1 - up) + 0.6 * way(a, stands + 0.7, stands + 1.9) ** 2);
  const mid = size * 0.17;
  const y = groundY(x, z) + hop * (1 - fall) - under;
  s.relics.slab.pose(
    [x + top[0] * mid, y + top[1] * mid, z + top[2] * mid],
    face,
    top,
    size,
    heat * Math.exp(-a * 1.2),
  );
}
