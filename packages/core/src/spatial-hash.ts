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

export class GridHash {
  /** Hits of the last `gather`: indices and squared distances (valid until the next gather or a growing build). */
  hits = new Int32Array(64);
  hitD2 = new Float64Array(64);
  private readonly o: GridHashOptions;
  private readonly start: Int32Array;
  private readonly fill: Int32Array;
  private list = new Int32Array(64);
  private key = new Int32Array(64);
  // positions copied in list order: scans read memory sequentially instead of xs[list[q]]
  private sx = new Float64Array(64);
  private sz = new Float64Array(64);
  // query cell bounds, set by bounds()
  private x0 = 0;
  private x1 = 0;
  private z0 = 0;
  private z1 = 0;

  constructor(o: GridHashOptions) {
    this.o = o;
    this.start = new Int32Array(o.cols * o.rows + 1);
    this.fill = new Int32Array(o.cols * o.rows);
  }

  /** Index points 0..n-1 at (xs[i], zs[i]). Positions are copied: queries measure from where points were here. */
  build(n: number, xs: ArrayLike<number>, zs: ArrayLike<number>): void {
    if (this.list.length < n) this.grow(n * 2);
    const { start, fill, key, list, sx, sz } = this;
    const cells = fill.length;
    start.fill(0);
    for (let i = 0; i < n; i++) {
      const k = this.cx(xs[i]) + this.cz(zs[i]) * this.o.cols;
      key[i] = k;
      start[k + 1]++;
    }
    for (let k = 1; k <= cells; k++) start[k] += start[k - 1];
    fill.set(start.subarray(0, cells));
    for (let i = 0; i < n; i++) {
      const q = fill[key[i]]++;
      list[q] = i;
      sx[q] = xs[i];
      sz[q] = zs[i];
    }
  }

  /** Calls fn(i, d2) for each indexed point within r of (x, z); skips i >= limit (points removed since build). */
  each(x: number, z: number, r: number, fn: (i: number, d2: number) => void, limit = Number.POSITIVE_INFINITY): void {
    this.bounds(x, z, r);
    const { start, list, sx, sz, x0, x1, z1 } = this;
    const cols = this.o.cols;
    const rr = r * r;
    // a row's cells are adjacent in the sorted list: scan cells x0..x1 of each row as one run
    for (let gz = this.z0; gz <= z1; gz++) {
      const end = start[gz * cols + x1 + 1];
      for (let q = start[gz * cols + x0]; q < end; q++) {
        const dx = sx[q] - x;
        const dz = sz[q] - z;
        const d2 = dx * dx + dz * dz;
        if (d2 > rr) continue;
        const i = list[q];
        if (i < limit) fn(i, d2);
      }
    }
  }

  /**
   * Like `each`, but writes the hits to `hits` / `hitD2` and returns their count, so a hot caller loops inline
   * instead of through a shared (megamorphic, never inlined) callback. Not re-entrant: read before the next gather.
   */
  gather(x: number, z: number, r: number, limit = Number.POSITIVE_INFINITY): number {
    this.bounds(x, z, r);
    const { start, list, sx, sz, hits, hitD2, x0, x1, z1 } = this;
    const cols = this.o.cols;
    const rr = r * r;
    let n = 0;
    for (let gz = this.z0; gz <= z1; gz++) {
      const end = start[gz * cols + x1 + 1];
      for (let q = start[gz * cols + x0]; q < end; q++) {
        const dx = sx[q] - x;
        const dz = sz[q] - z;
        const d2 = dx * dx + dz * dz;
        if (d2 > rr) continue;
        const i = list[q];
        if (i >= limit) continue;
        hits[n] = i;
        hitD2[n++] = d2;
      }
    }
    return n;
  }

  private grow(cap: number): void {
    this.list = new Int32Array(cap);
    this.key = new Int32Array(cap);
    this.sx = new Float64Array(cap);
    this.sz = new Float64Array(cap);
    this.hits = new Int32Array(cap);
    this.hitD2 = new Float64Array(cap);
  }

  private bounds(x: number, z: number, r: number): void {
    this.x0 = this.cx(x - r);
    this.x1 = this.cx(x + r);
    this.z0 = this.cz(z - r);
    this.z1 = this.cz(z + r);
  }

  private cx(x: number): number {
    return clamp(Math.floor((x - this.o.minX) / this.o.cell), 0, this.o.cols - 1);
  }

  private cz(z: number): number {
    return clamp(Math.floor((z - this.o.minZ) / this.o.cell), 0, this.o.rows - 1);
  }
}

export const createGridHash = (o: GridHashOptions): GridHash => new GridHash(o);
