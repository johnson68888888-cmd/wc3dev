// Reuse proof of a blocked shot only within a single target search. Heights can exempt trees, so a
// cached tree must stop every shot from this height. The nearest step and spacing are shared with the exact ray.
import { HALF } from './grid.ts';

export const RAY_STEP = 0.5;
export const NEAR = 1.5;
const PAD = 1e-7;
const DIAGONAL = Math.SQRT2 + PAD;
const shadow = new Float64Array(5);

export let treesOpaque = false;
export let blockedRays = 0;
export function resetShadow(solid: boolean): void {
  blockedRays = 0;
  treesOpaque = solid;
  shadow[0] = Number.POSITIVE_INFINITY;
}

/** A ray that samples the same opaque cell at the same step is blocked, unless it is the goal cell.
 * The extra cell diagonal guarantees it cannot be that ray's goal. Shrink rather than round at cell seams. */
export function noteShadow(x: number, z: number, ix: number, iz: number, step: number): void {
  blockedRays++;
  const t = step * RAY_STEP;
  shadow[0] = t + DIAGONAL;
  shadow[1] = (ix - HALF - x + PAD) / t;
  shadow[2] = (ix + 1 - HALF - x - PAD) / t;
  shadow[3] = (iz - HALF - z + PAD) / t;
  shadow[4] = (iz + 1 - HALF - z - PAD) / t;
}

export function inShadow(dx: number, dz: number, d: number): boolean {
  return d > shadow[0] && dx > shadow[1] * d && dx < shadow[2] * d && dz > shadow[3] * d && dz < shadow[4] * d;
}
