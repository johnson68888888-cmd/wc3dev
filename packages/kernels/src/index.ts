// Allocation and typed views over the Rust grid kernels. Allocate when loading a map and refresh on memory growth.
import { type GridHashOptions, GridSearch } from '@wc3dev/core';
import { K } from './binding.ts';
import { SightGrid } from './sight.ts';

/** Flow field rules and results in wasm memory (packages/rts createFlowField). */
export interface FlowKernel {
  /** Cost factor per cell (Infinity: never entered); write, then spread. */
  readonly enter: Float64Array;
  /** Padded (n + 2)² flags per cell: 1 solid, 2 open. */
  readonly flags: Uint8Array;
  readonly dist: Float32Array;
  readonly next: Int32Array;
  reset(): void;
  change(c: number, cost: number, flags: number): void;
  source(c: number): void;
  spread(): void;
  /** Frees the field's memory; the kernel is unusable after. */
  free(): void;
}

/** A flow field kernel for an n × n grid. Its arrays are getters: memory growth replaces them. */
function createFlowKernel(n: number): FlowKernel {
  const f = K.flow_new(n);
  const nn = n * n;
  const w = n + 2;
  let buf: ArrayBuffer | null = null;
  let enter = new Float64Array(0);
  let flags = new Uint8Array(0);
  let dist = new Float32Array(0);
  let next = new Int32Array(0);
  const views = (): void => {
    if (buf === K.memory.buffer) return;
    buf = K.memory.buffer;
    enter = new Float64Array(buf, K.flow_enter(f), nn);
    flags = new Uint8Array(buf, K.flow_flags(f), w * w);
    dist = new Float32Array(buf, K.flow_dist(f), nn);
    next = new Int32Array(buf, K.flow_next(f), nn);
  };
  views();
  return {
    get enter() {
      views();
      return enter;
    },
    get flags() {
      views();
      return flags;
    },
    get dist() {
      views();
      return dist;
    },
    get next() {
      views();
      return next;
    },
    change: (c, cost, flags) => K.flow_change(f, c, cost, flags),
    reset: () => K.flow_reset(f),
    source: (c) => K.flow_source(f, c),
    spread: () => K.flow_spread(f),
    free: () => K.flow_free(f),
  };
}

/** Rule numbers of a wide-passage search (bastion3d wide-paths.ts). */
export interface WideRules {
  /** cell of the camp */
  camp: number;
  /** half the map's side, m (cells are 1 m) */
  half: number;
  /** spawn band, m in from the map edge: inner, outer and side */
  band: readonly [number, number, number];
  treeCost: number;
  pocket: number;
}

/**
 * Wide passages of an n × n map (cell codes 0 free, 1 tree, 3 water, 4 cliff): fells trees in `block` so each spawn
 * side and larger clearing joins the camp's roomy ground, writes `wide` (1: joined roomy cell) and returns the felled
 * cells.
 */
function widePaths(n: number, block: Uint8Array, wide: Uint8Array, r: WideRules): Int32Array {
  const nn = n * n;
  const pb = K.mem_alloc(nn);
  const pw = K.mem_alloc(nn);
  const pf = K.mem_alloc(nn * 4);
  new Uint8Array(K.memory.buffer, pb, nn).set(block);
  const [inner, outer, side] = r.band;
  const count = K.wide_paths(n, pb, pw, pf, r.camp, r.half, inner, outer, side, r.treeCost, r.pocket);
  const buf = K.memory.buffer;
  block.set(new Uint8Array(buf, pb, nn));
  wide.set(new Uint8Array(buf, pw, nn));
  const felled = new Int32Array(buf, pf, count).slice();
  K.mem_free(pb, nn);
  K.mem_free(pw, nn);
  K.mem_free(pf, nn * 4);
  return felled;
}

/** Square filters on a three-level grid (0,1,2). Close then open the raised area and inset its highest band
 * by `inset` cells. A 3×3 vote smooths it before each small connected patch takes its longest border's level.
 * The exclusion mask restricts closing and keeps its cells at zero after all filters. */
export function terraces(
  n: number,
  levels: Uint8Array,
  forbidden: Uint8Array,
  filters: { close: number; open: number; inset: number; topOpen: number; minArea: number; passes: number },
): void {
  const { close, open, inset, topOpen, minArea, passes } = filters;
  const nn = n * n;
  if (!Number.isInteger(n) || n < 1 || levels.length !== nn || forbidden.length !== nn)
    throw new RangeError('Expected two square grids');
  for (const r of [close, open, inset, topOpen])
    if (!Number.isInteger(r) || r < 0 || r >= 64) throw new RangeError('Invalid filter radius');
  if (!Number.isInteger(minArea) || minArea < 0 || !Number.isInteger(passes) || passes < 0)
    throw new RangeError('Invalid patch filter');
  const p = K.mem_alloc(nn * 2);
  try {
    const data = new Uint8Array(K.memory.buffer, p, 2 * nn);
    data.set(levels);
    data.set(forbidden, nn);
    K.terraces(n, p, close, open, inset, topOpen, minArea, passes);
    levels.set(new Uint8Array(K.memory.buffer, p, nn));
  } finally {
    K.mem_free(p, nn * 2);
  }
}

/** Fractal noise over a map of cells, equal to @wc3dev/core `fbm3((x + ox) * freq, y, (z + oz) * freq, octaves)` at
 *  each cell centre (x, z) of an n × n map (n even, 1 m cells, centred on the origin). */
function fbmGrid(n: number, ox: number, oz: number, y: number, freq: number, octaves: number): Float64Array {
  const bytes = n * n * 8;
  const p = K.mem_alloc(bytes);
  K.fbm_grid(n, ox, oz, y, freq, octaves, p);
  const out = new Float64Array(K.memory.buffer, p, n * n).slice();
  K.mem_free(p, bytes);
  return out;
}

/** The crowd owns its grid. Both gathers and overlap queries use the same sorted positions in Wasm memory.
 *  Refresh views with begin() after map allocation. No run or build grows memory. */
export class OverlapKernel extends GridSearch {
  private readonly k: number;
  private pageEnd = 0;
  private pageStart = 0;
  private sweepLength = 0;
  private buf: ArrayBuffer | null = null;
  start = new Int32Array(0);
  list = this.start;
  sx = new Float64Array(0);
  sz = this.sx;
  /** Write after build, before run. A body may have moved, gone or arrived since the indexed snapshot.
   *  NaN x skips its query. A negative radius hides it from every other body. */
  qx = new Float32Array(0);
  qz = this.qx;
  rad = new Float64Array(0);
  /** Body i's overlaps, at[i]..at[i + 1] in the order of a grid gather, and depth (both radii - d) / d. */
  at = new Uint32Array(0);
  overlaps = this.at;
  depth = this.rad;

  readonly o: GridHashOptions;
  private readonly cap: number;
  readonly sight?: SightGrid;
  constructor(o: GridHashOptions, cap: number, wide: number, sightEdge = 0) {
    super();
    this.o = o;
    this.cap = cap;
    this.k = K.overlap_new(o.cols, o.rows, o.cell, o.minX, o.minZ, cap, wide);
    if (sightEdge > 0) this.sight = new SightGrid(this.k, cap, sightEdge);
    this.hits = new Int32Array(cap);
    this.hitD2 = new Float64Array(cap);
    this.begin();
  }

  begin(): void {
    const buf = K.memory.buffer;
    if (this.buf === buf) return;
    this.buf = buf;
    this.sight?.refresh(buf);
    const at = (which: number): number => K.overlap_buffer(this.k, which);
    const { cap, o } = this;
    this.start = new Int32Array(buf, at(0), o.cols * o.rows + 1);
    this.list = new Int32Array(buf, at(1), cap);
    this.sx = new Float64Array(buf, at(2), cap);
    this.sz = new Float64Array(buf, at(3), cap);
    this.qx = new Float32Array(buf, at(4), cap);
    this.qz = new Float32Array(buf, at(5), cap);
    this.rad = new Float64Array(buf, at(6), cap);
    this.at = new Uint32Array(buf, at(7), cap + 1);
    this.overlaps = new Uint32Array(buf, at(8), 8 * cap);
    this.depth = new Float64Array(buf, at(9), 8 * cap);
  }

  /** Snapshot 0..n-1 from a fixed pool. Copy whole buffers to avoid allocating temporary views each step. */
  build(n: number, x: Float32Array, z: Float32Array): void {
    this.begin();
    if (!Number.isInteger(n) || n > x.length || n > z.length || n < 0 || n > this.cap)
      throw new RangeError('crowd count');
    this.top = 0;
    this.count = n;
    this.sweepLength = 0;
    if (n < 256 || x.length > this.cap || z.length > this.cap) {
      for (let i = 0; i < n; i++) {
        this.qx[i] = x[i];
        this.qz[i] = z[i];
      }
    } else {
      this.qx.set(x);
      this.qz.set(z);
    }
    K.overlap_index(this.k, n);
  }

  /** Number of bodies answered before the shared 8 * cap budget ran out. */
  run(n: number): number {
    if (!Number.isInteger(n) || n < 0 || n > this.cap) throw new RangeError('crowd count');
    this.sweepLength = 0;
    return K.overlap_run(this.k, this.count, n);
  }
  /** Alternative to run for a descending update. Reuse the same buffer for arbitrarily dense groups. */
  sweep(n: number): void {
    if (!Number.isInteger(n) || n < 0 || n > this.cap) throw new RangeError('crowd count');
    this.sweepLength = this.pageEnd = n;
    this.pageStart = n - K.overlap_back(this.k, this.count, n, 1);
  }
  /** Call from n-1 towards 0 after sweep. Read at[row]..at[row+1] before asking for a new row. */
  row(i: number): number {
    if (!Number.isInteger(i) || i < 0 || i >= this.sweepLength) throw new RangeError('crowd row');
    if (i < this.pageStart || i >= this.pageEnd) {
      this.pageEnd = i + 1;
      this.pageStart = this.pageEnd - K.overlap_back(this.k, this.count, this.pageEnd, 0);
    }
    return this.pageEnd - 1 - i;
  }
  free(): void {
    this.sight?.free();
    K.overlap_free(this.k);
  }
}

export { MarchGrid } from './march.ts';
export { SpacingGrid } from './spacing.ts';
export { createFlowKernel, fbmGrid, widePaths };
