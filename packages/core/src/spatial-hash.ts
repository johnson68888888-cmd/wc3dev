// Uniform-grid spatial hash rebuilt each step by counting sort: O(n) build, no allocation after warm-up.
import { clamp } from './math.ts';

export interface GridHashOptions {
  /** Cell size in world units. */
  cell: number;
  /** World-space origin (min x / z) and size in cells; points outside are clamped to the border cells. */
  minX: number;
  minZ: number;
  cols: number;
  rows: number;
}

export interface GridHash {
  /** Index points 0..n-1 at (xs[i], zs[i]). Arrays are kept by reference for distance checks in `each`. */
  build(n: number, xs: ArrayLike<number>, zs: ArrayLike<number>): void;
  /** Calls fn(i, d2) for each indexed point within r of (x, z); skips i >= limit (points removed since build). */
  each(x: number, z: number, r: number, fn: (i: number, d2: number) => void, limit?: number): void;
}

export function createGridHash(o: GridHashOptions): GridHash {
  const cells = o.cols * o.rows;
  const start = new Int32Array(cells + 1);
  const fill = new Int32Array(cells);
  let list = new Int32Array(64);
  let key = new Int32Array(64);
  let px: ArrayLike<number> = [];
  let pz: ArrayLike<number> = [];
  const cx = (x: number): number => clamp(Math.floor((x - o.minX) / o.cell), 0, o.cols - 1);
  const cz = (z: number): number => clamp(Math.floor((z - o.minZ) / o.cell), 0, o.rows - 1);
  return {
    build(n, xs, zs) {
      px = xs;
      pz = zs;
      if (list.length < n) {
        list = new Int32Array(n * 2);
        key = new Int32Array(n * 2);
      }
      start.fill(0);
      for (let i = 0; i < n; i++) {
        const k = cx(xs[i] as number) + cz(zs[i] as number) * o.cols;
        key[i] = k;
        start[k + 1]++;
      }
      for (let k = 1; k <= cells; k++) start[k] = (start[k] as number) + (start[k - 1] as number);
      fill.set(start.subarray(0, cells));
      for (let i = 0; i < n; i++) {
        const k = key[i] as number;
        list[fill[k]++ as number] = i;
      }
    },
    each(x, z, r, fn, limit = Number.POSITIVE_INFINITY) {
      const x0 = cx(x - r);
      const x1 = cx(x + r);
      const z0 = cz(z - r);
      const z1 = cz(z + r);
      const rr = r * r;
      const cols = o.cols;
      const xs = px;
      const zs = pz;
      // a row's cells are adjacent in the sorted list: scan cells x0..x1 of each row as one run
      for (let gz = z0; gz <= z1; gz++) {
        const end = start[gz * cols + x1 + 1] as number;
        for (let q = start[gz * cols + x0] as number; q < end; q++) {
          const i = list[q] as number;
          if (i >= limit) continue;
          const dx = (xs[i] as number) - x;
          const dz = (zs[i] as number) - z;
          const d2 = dx * dx + dz * dz;
          if (d2 <= rr) fn(i, d2);
        }
      }
    },
  };
}
