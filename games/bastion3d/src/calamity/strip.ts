// A strip of ground ahead of a calamity, and who stands in it.
import type { Prey } from './prey.ts';

/** Whether p stands in the strip from `from` to `to` ahead of (x, z), `half` to each side. */
export function inStrip(p: Prey, x: number, z: number, yaw: number, from: number, to: number, half: number): boolean {
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  const [dx, dz] = [p.x - x, p.z - z];
  const along = dx * s + dz * c;
  return along > from - p.r && along < to + p.r && Math.abs(dx * c - dz * s) < half + p.r;
}
