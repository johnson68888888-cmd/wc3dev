// Cells near any of many spots, painted once: asking the mask beats measuring every cell against every spot.
import { HALF, N } from './grid.ts';

/** Marks (1) in `mask` the cells whose centre lies nearer than `r` m to one of the spots. */
export function markDiscs(mask: Uint8Array, spots: Iterable<{ x: number; z: number }>, r: number): void {
  const rr = r * r;
  const k = Math.ceil(r) + 1;
  for (const spot of spots) {
    const cx = Math.floor(spot.x + HALF);
    const cz = Math.floor(spot.z + HALF);
    for (let iz = Math.max(0, cz - k); iz <= Math.min(N - 1, cz + k); iz++) {
      const dz = iz - HALF + 0.5 - spot.z;
      for (let ix = Math.max(0, cx - k); ix <= Math.min(N - 1, cx + k); ix++) {
        const dx = ix - HALF + 0.5 - spot.x;
        if (dx * dx + dz * dz < rr) mask[iz * N + ix] = 1;
      }
    }
  }
}
