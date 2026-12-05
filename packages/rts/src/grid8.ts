// Square-grid basics for RTS pathfinding: cell rules and the 8 neighbour steps without corner cutting.

/** An n × n grid of cells; cell c = iz * n + ix. */
export interface GridRules {
  readonly n: number;
  /** Cell c blocks movement: diagonal steps may not cut past it, A* paths avoid it. */
  solid(c: number): boolean;
}

/** dx, dz, step length of the 8 neighbours; the first 4 are straight. */
const DIRS8: readonly (readonly [number, number, number])[] = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, Math.SQRT2],
  [1, -1, Math.SQRT2],
  [-1, 1, Math.SQRT2],
  [-1, -1, Math.SQRT2],
];

/** DIRS8 as columns for hot loops. */
export const DX8 = Int8Array.from(DIRS8, (d) => d[0]);
export const DZ8 = Int8Array.from(DIRS8, (d) => d[1]);
export const LEN8 = Float64Array.from(DIRS8, (d) => d[2]);

/**
 * Neighbour k of cell (ix, iz), or -1 when it is off the grid or a diagonal step would cut past a solid corner.
 */
export function step8(g: GridRules, ix: number, iz: number, k: number): number {
  const nx = ix + DX8[k];
  const nz = iz + DZ8[k];
  const n = g.n;
  if (nx < 0 || nz < 0 || nx >= n || nz >= n) return -1;
  if (k >= 4 && (g.solid(iz * n + nx) || g.solid(nz * n + ix))) return -1;
  return nz * n + nx;
}

/** Nearest non-solid cell to c that passes `ok`, by square rings up to `rings` away, or -1. */
export function nearestOpen(g: GridRules, c: number, rings: number, ok = (_c: number): boolean => true): number {
  const ix = c % g.n;
  const iz = (c / g.n) | 0;
  for (let r = 1; r <= rings; r++) {
    const nc = openOnRing(g, ix, iz, r, ok);
    if (nc >= 0) return nc;
  }
  return -1;
}

/** First non-solid cell passing ok (row by row) on the square ring r cells around (ix, iz), or -1. */
function openOnRing(g: GridRules, ix: number, iz: number, r: number, ok: (c: number) => boolean): number {
  const n = g.n;
  for (let dz = -r; dz <= r; dz++)
    for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
      const nx = ix + dx;
      const nz = iz + dz;
      if (nx < 0 || nz < 0 || nx >= n || nz >= n) continue;
      if (!g.solid(nz * n + nx) && ok(nz * n + nx)) return nz * n + nx;
    }
  return -1;
}
