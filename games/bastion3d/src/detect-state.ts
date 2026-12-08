// Detector list (a leaf, so zombies.ts can read it): the circles in which cloaked zombies show. detect.ts refills it.
import { ZRANK } from './data/zombies.ts';

export const DET = { n: 0, x: new Float64Array(64), z: new Float64Array(64), r2: new Float64Array(64) };

/** Adds a detector at (x, z) that reveals cloaked zombies within r m. */
export function detectPush(x: number, z: number, r: number): void {
  const k = DET.n++;
  if (k >= DET.x.length) {
    for (const key of ['x', 'z', 'r2'] as const) {
      const bigger = new Float64Array(DET.x.length * 2);
      bigger.set(DET[key]);
      DET[key] = bigger;
    }
  }
  DET.x[k] = x;
  DET.z[k] = z;
  DET.r2[k] = r * r;
}

/** Zombie row i is a shade (ZRANK.shade) that no detector reaches. Takes the columns, not x / z, so no double boxes. */
export function cloakHides(rank: Uint8Array, xs: Float32Array, zs: Float32Array, i: number): boolean {
  if (rank[i] !== ZRANK.shade) return false;
  for (let k = 0; k < DET.n; k++) {
    const dx = xs[i] - DET.x[k];
    const dz = zs[i] - DET.z[k];
    if (dx * dx + dz * dz <= DET.r2[k]) return false;
  }
  return true;
}
