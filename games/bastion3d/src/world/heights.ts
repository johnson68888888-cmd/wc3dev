// Ground height over the map from the cell heights: per cell corner (the lowest cell touching it, water counted at
// its surface 0 unless the corner is all water), bilinear between. Units, buildings and effects stand on groundY; a
// building needs flat cells. No three / DOM.
import { CELL, gBlock, gHeight, HALF, N, NN } from './grid.ts';

/** Height per cell corner, (N + 1)² row-major; replaced per map (cornerHeights). */
export let gCorner = new Float32Array(0);
/** Lowest and highest corner of the map. */
export const RELIEF_SPAN = { lo: 0, hi: 0 };

/** Recomputes the corner heights after the cells' heights are set. */
export function cornerHeights(): void {
  const M = N + 1;
  gCorner = new Float32Array(M * M);
  RELIEF_SPAN.lo = 0;
  RELIEF_SPAN.hi = 0;
  for (let iz = 0; iz <= N; iz++)
    for (let ix = 0; ix <= N; ix++) {
      const h = Math.fround(corner(ix, iz));
      gCorner[iz * M + ix] = h;
      RELIEF_SPAN.lo = Math.min(RELIEF_SPAN.lo, h);
      RELIEF_SPAN.hi = Math.max(RELIEF_SPAN.hi, h);
    }
}
function corner(ix: number, iz: number): number {
  let low = Number.POSITIVE_INFINITY;
  let wet = 0;
  let n = 0;
  for (let dz = -1; dz <= 0; dz++)
    for (let dx = -1; dx <= 0; dx++) {
      const x = Math.min(N - 1, Math.max(0, ix + dx));
      const z = Math.min(N - 1, Math.max(0, iz + dz));
      const c = z * N + x;
      if (gBlock[c] === CELL.water) {
        wet += gHeight[c];
        n++;
        low = Math.min(low, 0);
      } else low = Math.min(low, gHeight[c]);
    }
  return n === 4 ? wet / 4 : low;
}

/** Ground height at world (x, z); clamped to the map's edge outside it. */
export function groundY(x: number, z: number): number {
  const M = N + 1;
  const fx = Math.min(N, Math.max(0, x + HALF));
  const fz = Math.min(N, Math.max(0, z + HALF));
  const ix = Math.min(N - 1, Math.floor(fx));
  const iz = Math.min(N - 1, Math.floor(fz));
  const tx = fx - ix;
  const tz = fz - iz;
  const o = iz * M + ix;
  const a = gCorner[o] + (gCorner[o + 1] - gCorner[o]) * tx;
  const b = gCorner[o + M] + (gCorner[o + M + 1] - gCorner[o + M]) * tx;
  return a + (b - a) * tz;
}

/** Result slots of groundYIdx (a double returned from a call is a heap number in hot paths). */
export const GY = new Float64Array(2);
/** groundY at (xs[xi], zs[zi]) into GY[slot]: hot callers pass arrays and indices, no doubles cross the call. */
export function groundYIdx(xs: ArrayLike<number>, xi: number, zs: ArrayLike<number>, zi: number, slot = 0): void {
  const M = N + 1;
  const g = gCorner;
  const fx = Math.min(N, Math.max(0, (xs[xi] as number) + HALF));
  const fz = Math.min(N, Math.max(0, (zs[zi] as number) + HALF));
  const ix = Math.min(N - 1, Math.floor(fx));
  const iz = Math.min(N - 1, Math.floor(fz));
  const tx = fx - ix;
  const tz = fz - iz;
  const o = iz * M + ix;
  const a = (g[o] as number) + ((g[o + 1] as number) - (g[o] as number)) * tx;
  const b = (g[o + M] as number) + ((g[o + M + 1] as number) - (g[o + M] as number)) * tx;
  GY[slot] = a + (b - a) * tz;
}

/** All corners of the cells at one height (a building's footprint must be flat). */
export function flatCells(cells: readonly number[]): boolean {
  const M = N + 1;
  const c0 = cells[0];
  if (c0 === undefined || c0 < 0 || c0 >= NN) return false;
  const h = gCorner[((c0 / N) | 0) * M + (c0 % N)];
  for (const c of cells) {
    if (c < 0) return false;
    const o = ((c / N) | 0) * M + (c % N);
    if (gCorner[o] !== h || gCorner[o + 1] !== h || gCorner[o + M] !== h || gCorner[o + M + 1] !== h) return false;
  }
  return true;
}
