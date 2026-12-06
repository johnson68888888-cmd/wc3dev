// Square-grid basics for RTS pathfinding: cell rules and the 8 neighbour steps without corner cutting.

/** An n × n grid of cells; cell c = iz * n + ix. */
export interface GridRules {
  readonly n: number;
  /** Cell c blocks movement: diagonal steps may not cut past it, A* paths avoid it. */
  solid(c: number): boolean;
}

/** (dx, dz) of the 4 straight neighbours: +x, -x, +z, -z. */
export const DIRS4 = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/** dx, dz, step length of the 8 neighbours; the first 4 are straight. */
const DIRS8: readonly (readonly [number, number, number])[] = [
  ...DIRS4.map(([dx, dz]) => [dx, dz, 1] as const),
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

/**
 * Nearest non-solid cell to c (by straight-line distance; ties: row by row) that passes `ok`, at most `rings`
 * square rings away, or -1.
 */
export function nearestOpen(g: GridRules, c: number, rings: number, ok = (_c: number): boolean => true): number {
  const near = { c: -1, d2: Number.POSITIVE_INFINITY };
  // ring r is at least r away: once a hit is nearer than that, no later ring can beat it
  for (let r = 1; r <= rings && r * r < near.d2; r++) openOnRing(g, c, r, ok, near);
  return near.c;
}

/** Keeps in `near` the nearest non-solid cell passing ok on the square ring r cells around c. */
function openOnRing(g: GridRules, c: number, r: number, ok: (c: number) => boolean, near: { c: number; d2: number }) {
  const n = g.n;
  const ix = c % n;
  const iz = (c / n) | 0;
  for (let dz = -r; dz <= r; dz++)
    for (let dx = -r; dx <= r; dx += Math.abs(dz) === r ? 1 : 2 * r) {
      const nx = ix + dx;
      const nz = iz + dz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= near.d2 || nx < 0 || nz < 0 || nx >= n || nz >= n) continue;
      if (g.solid(nz * n + nx) || !ok(nz * n + nx)) continue;
      near.c = nz * n + nx;
      near.d2 = d2;
    }
}
