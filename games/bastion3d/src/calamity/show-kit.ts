// What the matriarch's shows are built from: thrown drops, walls of dust, rings of broken crust.
import { dice } from '../fx/dice.ts';
import type { Melt } from '../fx/melt.ts';
import { crustPlate } from '../sky/slab.ts';
import { groundY } from '../world/heights.ts';
import type { Omen } from './arena.ts';
import { type Brood, CLOD } from './brood.ts';

export const spent = (k: number): number => 1 - Math.exp(-k);
export const TAU = Math.PI * 2;
export type OmenShow = (s: Brood, o: Omen, a: number) => void;
/** Heavy drops thrown from (x, y, z), most of them along `yaw`. */
export function gushOf(m: Melt, o: Omen, a: number, n: number, speed: number, wide: number, size: number): void {
  if (a <= 0 || a > 1.3) return;
  for (let i = 0; i < n; i++) {
    const j = o.seed + i * 3;
    const turn = o.yaw + (dice(j, 1) - 0.5) * 2 * wide;
    const v = speed * (0.25 + 0.75 * dice(j, 2));
    const lift = 1.5 + speed * 0.75 * dice(j, 3);
    const y = o.y + lift * a - 8.5 * a * a;
    const [x, z] = [o.x + Math.sin(turn) * v * a, o.z + Math.cos(turn) * v * a];
    if (y < groundY(x, z)) continue;
    m.gob(
      x,
      y,
      z,
      Math.sin(turn) * v,
      lift - 17 * a,
      Math.cos(turn) * v,
      size * (0.3 + 0.7 * dice(j, 4) ** 2),
      1 - a * 0.7,
    );
  }
}
/** A low wall of dust running out from a circle. */
export function dustWall(
  s: Brood,
  x: number,
  z: number,
  from: number,
  far: number,
  b: number,
  n: number,
  size: number,
  seed: number,
): void {
  if (b <= 0 || b > 1.7) return;
  for (let i = 0; i < n; i++) {
    const j = seed + i * 5;
    const turn = ((i + dice(j, 1)) / n) * TAU;
    const r = from + far * spent(b * 5) * (0.7 + 0.5 * dice(j, 2));
    const [px, pz] = [x + Math.sin(turn) * r, z + Math.cos(turn) * r];
    s.dust(px, groundY(px, pz) + 0.4 + b, pz, size * (0.7 + 0.5 * dice(j, 3)) + b * 2.2, j, 0.06 + b * 0.55, CLOD);
  }
}
export function plates(
  s: Brood,
  x: number,
  z: number,
  r: number,
  b: number,
  n: number,
  size: number,
  seed: number,
): void {
  for (let i = 0; i < n; i++) {
    const j = seed + i * 7;
    const turn = ((i + 0.7 * dice(j, 1)) / n) * TAU;
    const far = r * (0.9 + 0.35 * dice(j, 2));
    crustPlate(
      s.air,
      x + Math.sin(turn) * far,
      z + Math.cos(turn) * far,
      Math.PI / 2 - turn,
      b,
      size * (0.55 + 0.7 * dice(j, 3)),
      j,
      0.9 + dice(j, 4),
      0,
    );
  }
}
/** Seconds since `o` was cut off, at the age `now`; -1 while it was not. */
export const brokeAt = (o: Omen, now: number): number => (o.cut === undefined ? -1 : now - (o.cut - o.at));
