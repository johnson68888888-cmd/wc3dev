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
  march_new(n: number): number;
  march_free(s: number): void;
  march_buffer(s: number, k: number): number;
  march_commit(s: number, radius: number, bias: number): void;
  march_run(s: number, count: number): number;
  spacing_new(width: number, cell: number, cap: number, classes: number): number;
  spacing_free(s: number): void;
  spacing_buffer(s: number, which: number): number;
  spacing_index(s: number, n: number): void;
  spacing_move(s: number, i: number, x: number, z: number, radius: number, group: number): void;
  spacing_push(
    s: number,
    i: number,
    x: number,
    z: number,
    radius: number,
    group: number,
    range: number,
    minSq: number,
  ): void;
  sight_new(n: number, cap: number, grid: number): number;
  sight_track(s: number, grid: number): void;
  sight_moved(s: number, grid: number, i: number): void;
  sight_free(s: number): void;
  sight_buffer(s: number, k: number): number;
  sight_commit(s: number): void;
  sight_nearest(
    s: number,
    grid: number,
    x: number,
    z: number,
    range: number,
    live: number,
    wide: number,
    shift: number,
    near: number,
    step: number,
    a: number,
    b: number,
    slot: number,
    tracked: number,
  ): number;
  sight_approach(
    s: number,
    grid: number,
    x: number,
    z: number,
    range: number,
    wide: number,
    reach: number,
    probe: number,
    width: number,
    pass: number,
    tracked: number,
  ): number;
  sight_scan(
    s: number,
    grid: number,
    x: number,
    z: number,
    r: number,
    shift: number,
    near: number,
    step: number,
    a: number,
    b: number,
    limit: number,
    slot: number,
    tracked: number,
    surface: number,
  ): number;
  flow_new(n: number): number;
  flow_free(f: number): void;
  flow_enter(f: number): number;
  flow_flags(f: number): number;
  flow_dist(f: number): number;
  flow_next(f: number): number;
  flow_change(f: number, c: number, cost: number, flags: number): void;
  flow_reset(f: number): void;
  flow_source(f: number, c: number): void;
  flow_spread(f: number): void;
  fbm_grid(n: number, ox: number, oz: number, y: number, freq: number, octaves: number, out: number): void;
  overlap_new(cols: number, rows: number, cell: number, minX: number, minZ: number, cap: number, wide: number): number;
  overlap_free(k: number): void;
  overlap_buffer(k: number, which: number): number;
  overlap_index(k: number, count: number): void;
  overlap_run(k: number, count: number, n: number): number;
  overlap_back(k: number, count: number, n: number, first: number): number;
  terraces(
    n: number,
    ptr: number,
    close: number,
    open: number,
    inset: number,
    topOpen: number,
    minArea: number,
    passes: number,
  ): void;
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
export const K = instance.exports as unknown as Exports;
