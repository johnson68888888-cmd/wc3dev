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

export { createFlowKernel, fbmGrid, widePaths };
