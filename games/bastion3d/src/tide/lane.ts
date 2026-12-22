// A cast's own axes on the ground, and the two curves its water moves by.
import { groundY } from '../world/heights.ts';
import type { Cast } from './court.ts';

export const sat = (v: number): number => Math.min(1, Math.max(0, v));
export const glide = (v: number): number => {
  const u = sat(v);
  return u * u * (3 - 2 * u);
};
/** World point `a` metres ahead of a cast and `b` to its right. */
export function fromCast(c: Cast, a: number, b: number): [number, number, number] {
  const [s, k] = [Math.sin(c.yaw), Math.cos(c.yaw)];
  const x = c.x + s * a - k * b;
  const z = c.z + k * a + s * b;
  return [x, groundY(x, z), z];
}

/** Fades a warning in at once and out after the blow; a cut one goes quickly. */
export const shown = (c: Cast, t: number, hit: number): number =>
  c.cut ? 1 - sat((t - c.end) / 0.25) : Math.min(sat(t / 0.18), 1 - sat((t - hit) / 0.3));
