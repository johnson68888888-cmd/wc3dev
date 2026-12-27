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

/** Runs of three neighbouring cells share one range of the counting-sort buffer. Ordered by the closest
 * possible squared distance (in cell widths) from the source cell. Touching cells have zero separation. */
function cellOrder(radius: number): { left: Int32Array; right: Int32Array; z: Int32Array; min2: Int32Array } {
  const runs: { left: number; right: number; z: number; d: number }[] = [];
  for (let z = -radius; z <= radius; z++)
    for (let x = -3 * Math.floor((radius + 1) / 3); x <= radius + 1; x += 3) {
      const d = Math.max(0, Math.abs(x) - 2) ** 2 + Math.max(0, Math.abs(z) - 1) ** 2;
      runs.push({ left: Math.max(-radius, x - 1), right: Math.min(radius, x + 1), z, d });
    }
  runs.sort((a, b) => a.d - b.d || Math.abs(a.z) - Math.abs(b.z));
  return {
    left: Int32Array.from(runs, (c) => c.left),
    right: Int32Array.from(runs, (c) => c.right),
    z: Int32Array.from(runs, (c) => c.z),
    min2: Int32Array.from(runs, (c) => c.d),
  };
}

/** Cursor over grid runs, nearest first. Keep one per caller outside loops. Shrink bound2 after accepting a hit
 * to stop as soon as all remaining points are too far away. The caller ranks points and decides ties. */
export class NearRuns {
  private readonly runs: ReturnType<typeof cellOrder>;
  private x0 = 0;
  private z0 = 0;
  private k = 0;
  from = 0;
  end = 0;
  bound2 = 0;

  readonly radius: number;

  constructor(radius: number) {
    if (!Number.isInteger(radius) || radius < 1) throw new RangeError('NearRuns needs a positive cell count');
    this.radius = radius;
    this.runs = cellOrder(radius);
  }

  /** Precondition: r < radius * cell. Wide searches should use GridSearch.gather. */
  begin(o: GridHashOptions, x: number, z: number, r: number): void {
    if (!(r >= 0 && r < this.radius * o.cell)) throw new RangeError('Radius outside the precomputed grid runs');
    this.x0 = Math.min(o.cols - 1, Math.max(0, Math.floor((x - o.minX) / o.cell)));
    this.z0 = Math.min(o.rows - 1, Math.max(0, Math.floor((z - o.minZ) / o.cell)));
    this.k = 0;
    this.bound2 = r * r;
  }

  /** When true, [from, end) is in sorted order, directly indexing list / sx / sz. */
  next(grid: GridSearch): boolean {
    const { o, start } = grid;
    const runs = this.runs;
    while (this.k < runs.z.length) {
      const k = this.k++;
      if (runs.min2[k] * o.cell * o.cell > this.bound2 + 1e-8) return false;
      const gz = this.z0 + runs.z[k];
      const left = Math.max(0, this.x0 + runs.left[k]);
      const right = Math.min(o.cols - 1, this.x0 + runs.right[k]);
      if (left > right || gz < 0 || gz >= o.rows) continue;
      const row = gz * o.cols;
      this.from = start[row + left];
      this.end = start[row + right + 1];
      if (this.end > this.from) return true;
    }
    return false;
  }
}

/** Cells per block of `used`, as a power of two. */
const BLOCK = 4;

/** Shared queries over a cell-sorted snapshot. The writer can be the JS counting sort or a crowd in Wasm. */
export abstract class GridSearch {
  /** Hits of the last `gather`: indices and squared distances (valid until the next gather or a growing build). */
  hits = new Int32Array(64);
  hitD2 = new Float64Array(64);
  /** The current query: x, z, r, limit (scan reads it) */
  private readonly query = new Float64Array(4);
  abstract readonly o: GridHashOptions;
  abstract readonly start: Int32Array;
  abstract readonly list: Int32Array;
  abstract readonly sx: Float64Array;
  abstract readonly sz: Float64Array;
  // points indexed by the last build; `each` hits, stacked for nested calls
  count = 0;
  private stackIdx = new Int32Array(64);
  private stackD2 = new Float64Array(64);
  protected top = 0;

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
}

export class GridHash extends GridSearch {
  readonly o: GridHashOptions;
  /** The points in cell order: cell c (column + row × cols) holds start[c]..start[c + 1] of `list` (indices) and
   *  `sx` / `sz` (positions copied in that order: scans read memory sequentially instead of xs[list[q]]) */
  readonly start: Int32Array;
  private readonly fill: Int32Array;
  /** 1: the block of 1 << BLOCK cells has points */
  private readonly used: Uint8Array;
  list = new Int32Array(64);
  sx = new Float64Array(64);
  sz = new Float64Array(64);
  private key = new Int32Array(64);
  constructor(o: GridHashOptions) {
    super();
    this.o = o;
    this.start = new Int32Array(o.cols * o.rows + 1);
    // one spare entry so build() can memcpy all of start without a subarray view
    this.fill = new Int32Array(o.cols * o.rows + 1);
    this.used = new Uint8Array(((o.cols * o.rows) >> BLOCK) + 1);
  }

  /** Index points 0..n-1 at (xs[i], zs[i]). Positions are copied: queries measure from where points were here. */
  build(n: number, xs: ArrayLike<number>, zs: ArrayLike<number>): void {
    if (this.list.length < n) this.grow(n * 2);
    this.count = n;
    this.top = 0;
    const { start, fill, key, list, sx, sz, used } = this;
    const { cols, rows, minX, minZ, cell } = this.o;
    start.fill(0);
    used.fill(0);
    for (let i = 0; i < n; i++) {
      // NaN falls into cell 0: a NaN key would skip the count but still place the point, overwriting another cell's
      const cx = Math.floor((xs[i] - minX) / cell);
      const cz = Math.floor((zs[i] - minZ) / cell);
      const k = (cx > 0 ? Math.min(cx, cols - 1) : 0) + (cz > 0 ? Math.min(cz, rows - 1) : 0) * cols;
      key[i] = k;
      start[k + 1]++;
      used[(k + 1) >> BLOCK] = 1;
    }
    this.sumCounts();
    fill.set(start);
    for (let i = 0; i < n; i++) {
      const q = fill[key[i]]++;
      list[q] = i;
      sx[q] = xs[i];
      sz[q] = zs[i];
    }
  }

  /** Turns the counts in start into running sums, filling the stretches without points in one go. */
  private sumCounts(): void {
    const { start, used } = this;
    let sum = 0;
    for (let b = 0; b < used.length; ) {
      let end = b;
      while (end < used.length && used[end] === 0) end++;
      if (end > b) start.fill(sum, b << BLOCK, end << BLOCK);
      const to = Math.min((end + 1) << BLOCK, start.length);
      for (let k = end << BLOCK; k < to; k++) {
        sum += start[k];
        start[k] = sum;
      }
      b = end + 1;
    }
  }

  private grow(cap: number): void {
    this.list = new Int32Array(cap);
    this.key = new Int32Array(cap);
    this.sx = new Float64Array(cap);
    this.sz = new Float64Array(cap);
    this.hits = new Int32Array(cap);
    this.hitD2 = new Float64Array(cap);
  }
}

export const createGridHash = (o: GridHashOptions): GridHash => new GridHash(o);
