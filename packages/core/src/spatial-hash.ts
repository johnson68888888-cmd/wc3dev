// Uniform-grid spatial hash rebuilt each step by counting sort: O(n) build, no allocation after warm-up.
import { resized } from './grow.ts';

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
  /** The current query: x, z, r, limit (scan reads it) */
  private readonly query = new Float64Array(4);
  private readonly o: GridHashOptions;
  private readonly start: Int32Array;
  private readonly fill: Int32Array;
  private list = new Int32Array(64);
  private key = new Int32Array(64);
  // positions copied in list order: scans read memory sequentially instead of xs[list[q]]
  private sx = new Float64Array(64);
  private sz = new Float64Array(64);
  // points indexed by the last build; `each` hits, stacked for nested calls
  private count = 0;
  private stackIdx = new Int32Array(64);
  private stackD2 = new Float64Array(64);
  private top = 0;

  constructor(o: GridHashOptions) {
    this.o = o;
    this.start = new Int32Array(o.cols * o.rows + 1);
    // one spare entry so build() can memcpy all of start without a subarray view
    this.fill = new Int32Array(o.cols * o.rows + 1);
  }

  /** Index points 0..n-1 at (xs[i], zs[i]). Positions are copied: queries measure from where points were here. */
  build(n: number, xs: ArrayLike<number>, zs: ArrayLike<number>): void {
    if (this.list.length < n) this.grow(n * 2);
    this.count = n;
    this.top = 0;
    const { start, fill, key, list, sx, sz } = this;
    const cells = fill.length - 1;
    start.fill(0);
    for (let i = 0; i < n; i++) {
      const k = this.cx(xs[i]) + this.cz(zs[i]) * this.o.cols;
      key[i] = k;
      start[k + 1]++;
    }
    for (let k = 1; k <= cells; k++) start[k] += start[k - 1];
    fill.set(start);
    for (let i = 0; i < n; i++) {
      const q = fill[key[i]]++;
      list[q] = i;
      sx[q] = xs[i];
      sz[q] = zs[i];
    }
  }

  /** Calls fn(i, d2) for each indexed point within r of (x, z); skips i >= limit (points removed since build). */
  each(x: number, z: number, r: number, fn: (i: number, d2: number) => void, limit = Number.POSITIVE_INFINITY): void {
    // hits go on a stack past those of the calls in progress: fn may query again (nested each or gather)
    const at = this.top;
    if (this.stackIdx.length < at + this.count) {
      this.stackIdx = resized(this.stackIdx, (at + this.count) * 2);
      this.stackD2 = resized(this.stackD2, (at + this.count) * 2);
    }
    const { stackIdx, stackD2 } = this;
    this.setQuery(x, z, r, limit);
    const end = at + this.scan(stackIdx, stackD2, at);
    this.top = end;
    for (let k = at; k < end; k++) fn(stackIdx[k], stackD2[k]);
    this.top = at;
  }

  /**
   * Like `each`, but writes the hits to `hits` / `hitD2` and returns their count, so a hot caller loops inline
   * instead of through a shared (megamorphic, never inlined) callback. Not re-entrant: read before the next gather.
   */
  gather(x: number, z: number, r: number, limit = Number.POSITIVE_INFINITY): number {
    this.setQuery(x, z, r, limit);
    return this.scan(this.hits, this.hitD2, 0);
  }

  private setQuery(x: number, z: number, r: number, limit: number): void {
    const q = this.query;
    q[0] = x;
    q[1] = z;
    q[2] = r;
    q[3] = limit;
  }

  /** Writes points of the query (within r of (x, z), below limit) to idx / d2s from `at`; returns how many. The
   *  query comes in a typed array, not as arguments: a caller V8 compiles without inlining scan would box doubles
   *  passed to it on every query (bastion3d's zombie move: 134 KB per siege step on Node 27). */
  private scan(idx: Int32Array, d2s: Float64Array, at: number): number {
    const { start, list, sx, sz, query } = this;
    const x = query[0];
    const z = query[1];
    const r = query[2];
    const limit = query[3];
    const { cols, rows, minX, minZ, cell } = this.o;
    const x0 = Math.min(Math.max(Math.floor((x - r - minX) / cell), 0), cols - 1);
    const x1 = Math.min(Math.max(Math.floor((x + r - minX) / cell), 0), cols - 1);
    const z0 = Math.min(Math.max(Math.floor((z - r - minZ) / cell), 0), rows - 1);
    const z1 = Math.min(Math.max(Math.floor((z + r - minZ) / cell), 0), rows - 1);
    const rr = r * r;
    let n = at;
    // a row's cells are adjacent in the sorted list: scan cells x0..x1 of each row as one run
    for (let gz = z0; gz <= z1; gz++) {
      const end = start[gz * cols + x1 + 1];
      for (let q = start[gz * cols + x0]; q < end; q++) {
        const dx = sx[q] - x;
        const dz = sz[q] - z;
        const d2 = dx * dx + dz * dz;
        const i = list[q];
        // branchless: always write, keep it only if it counts (a minority of points: a branch mispredicts; -16 % on
        // bastion3d's siege step). !(d2 > rr), not d2 <= rr: a NaN position stays a hit, as in a plain skip-if.
        idx[n] = i;
        d2s[n] = d2;
        n += +!(d2 > rr) & +!(i >= limit);
      }
    }
    return n - at;
  }

  private grow(cap: number): void {
    this.list = new Int32Array(cap);
    this.key = new Int32Array(cap);
    this.sx = new Float64Array(cap);
    this.sz = new Float64Array(cap);
    this.hits = new Int32Array(cap);
    this.hitD2 = new Float64Array(cap);
  }

  // NaN falls into cell 0: a NaN key would skip the count but still place the point, overwriting another cell's slot
  private cx(x: number): number {
    const c = Math.floor((x - this.o.minX) / this.o.cell);
    return c > 0 ? Math.min(c, this.o.cols - 1) : 0;
  }

  private cz(z: number): number {
    const c = Math.floor((z - this.o.minZ) / this.o.cell);
    return c > 0 ? Math.min(c, this.o.rows - 1) : 0;
  }
}

export const createGridHash = (o: GridHashOptions): GridHash => new GridHash(o);
