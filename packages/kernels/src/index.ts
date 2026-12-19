// Rust kernels (packages/kernels/rust) compiled to WebAssembly: one instance per thread, instantiated synchronously at
// import (no top-level await: classic workers and file:// pages need it; the module is far below Chrome's 8 MB
// main-thread compile limit).
// Typed arrays view the module's memory in place; a growing memory replaces its buffer, so views are re-made then.
import { WASM_BASE64 } from './wasm-bytes.ts';

/** The module's exports (rust/src/*.rs `extern "C"` functions). */
interface Exports {
  memory: WebAssembly.Memory;
  mem_alloc(bytes: number): number;
  mem_free(ptr: number, bytes: number): void;
  flow_new(n: number): number;
  flow_free(f: number): void;
  flow_enter(f: number): number;
  flow_flags(f: number): number;
  flow_dist(f: number): number;
  flow_next(f: number): number;
  flow_reset(f: number): void;
  flow_source(f: number, c: number): void;
  flow_spread(f: number): void;
  fbm_grid(n: number, ox: number, oz: number, y: number, freq: number, octaves: number, out: number): void;
  overlap_new(cols: number, rows: number, cell: number, minX: number, minZ: number, cap: number, wide: number): number;
  overlap_free(k: number): void;
  overlap_buffer(k: number, which: number): number;
  overlap_run(k: number, count: number, n: number): number;
  wide_paths(
    n: number,
    block: number,
    wide: number,
    felled: number,
    camp: number,
    half: number,
    inner: number,
    outer: number,
    side: number,
    treeCost: number,
    pocket: number,
  ): number;
}

function decode(b64: string): Uint8Array<ArrayBuffer> {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

const instance = new WebAssembly.Instance(new WebAssembly.Module(decode(WASM_BASE64)));
const K = instance.exports as unknown as Exports;

/** Flow field rules and results in wasm memory (packages/rts createFlowField). */
export interface FlowKernel {
  /** Cost factor per cell (Infinity: never entered); write, then spread. */
  readonly enter: Float64Array;
  /** Padded (n + 2)² flags per cell: 1 solid, 2 open. */
  readonly flags: Uint8Array;
  readonly dist: Float32Array;
  readonly next: Int32Array;
  reset(): void;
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

/** Points sorted by grid cell, as @wc3dev/core GridHash keeps them. */
interface CellOrder {
  /** cell c holds start[c]..start[c + 1] of the arrays below */
  readonly start: Int32Array;
  readonly list: Int32Array;
  readonly sx: Float64Array;
  readonly sz: Float64Array;
}

/** Which round bodies of a crowd overlap. Its arrays are fields, for hot loops: `begin` renews them if the wasm memory
 *  has grown since (creating any kernel may grow it; a run never does). */
export interface OverlapKernel {
  /** Write before `run`, per body: where it asks from (NaN: it asks for nothing) and its radius (negative: no body). */
  readonly qx: Float32Array;
  readonly qz: Float32Array;
  readonly rad: Float64Array;
  /** Body i's overlaps, at[i]..at[i + 1] in the order of a GridHash.gather: the other body and the depth as a share
   *  of the distance between them, (both radii - d) / d. */
  readonly at: Uint32Array;
  readonly hits: Uint32Array;
  readonly depth: Float64Array;
  begin(): void;
  /** Finds the overlaps of bodies 0..n-1 among the `count` points of g (32-bit floats; none has a body from n on).
   *  Stops when 8 overlaps per `cap` are used up; returns how many bodies have their list. */
  run(g: CellOrder, count: number, n: number): number;
  free(): void;
}

/** An overlap kernel on the grid `o` for up to `cap` bodies; one wider than `wide` is found only from within radius +
 *  `wide` of the asker. */
function createOverlapKernel(
  o: { cell: number; minX: number; minZ: number; cols: number; rows: number },
  cap: number,
  wide: number,
): OverlapKernel {
  const k = K.overlap_new(o.cols, o.rows, o.cell, o.minX, o.minZ, cap, wide);
  let buf: ArrayBuffer | null = null;
  let start = new Int32Array(0);
  let list = start;
  let px = new Float32Array(0);
  let pz = px;
  const self = {
    qx: px,
    qz: px,
    rad: new Float64Array(0),
    at: new Uint32Array(0),
    hits: new Uint32Array(0),
    depth: new Float64Array(0),
    begin(): void {
      if (buf === K.memory.buffer) return;
      buf = K.memory.buffer;
      const at = (which: number): number => K.overlap_buffer(k, which);
      start = new Int32Array(buf, at(0), o.cols * o.rows + 1);
      list = new Int32Array(buf, at(1), cap);
      px = new Float32Array(buf, at(2), cap);
      pz = new Float32Array(buf, at(3), cap);
      self.qx = new Float32Array(buf, at(4), cap);
      self.qz = new Float32Array(buf, at(5), cap);
      self.rad = new Float64Array(buf, at(6), cap);
      self.at = new Uint32Array(buf, at(7), cap + 1);
      self.hits = new Uint32Array(buf, at(8), 8 * cap);
      self.depth = new Float64Array(buf, at(9), 8 * cap);
    },
    run(g: CellOrder, count: number, n: number): number {
      start.set(g.start);
      for (let q = 0; q < count; q++) {
        list[q] = g.list[q];
        px[q] = g.sx[q];
        pz[q] = g.sz[q];
      }
      return K.overlap_run(k, count, n);
    },
    free: () => K.overlap_free(k),
  };
  self.begin();
  return self;
}

export { createFlowKernel, createOverlapKernel, fbmGrid, widePaths };
