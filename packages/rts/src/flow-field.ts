// Multi-source Dijkstra flow field on a grid: distance to the nearest source and the next cell toward it. The search
// runs in Rust (@wc3dev/kernels, rust/src/flow.rs); this side caches the rules per cell into the kernel's memory.
import { createFlowKernel } from '@wc3dev/kernels';
import type { GridRules } from './grid8.ts';

export interface FlowRules extends GridRules {
  /** Cost factor (≥ 1, or Infinity: never) of stepping into cell c; a step costs its length × enter(c). */
  enter(c: number): number;
  /** The field extends to cell c (something can stand there and walk out of it). */
  open(c: number): boolean;
}

export interface FlowField {
  /** Path cost from each cell to the nearest source (Infinity: unreachable). Read it again after a new field is
   *  made: wasm memory growth replaces the array. */
  readonly dist: Float32Array;
  /** Next cell toward the nearest source (-1 at sources and unreachable cells); re-read like dist. */
  readonly next: Int32Array;
  /** Reads every cell's rules into the field: before the first reset, and after changes not passed to readCell. */
  readAll(): void;
  /** Re-reads cell c's rules after they changed. */
  readCell(c: number): void;
  /** Starts a new field over the rules last read: clears it; then add sources and call spread(). */
  reset(): void;
  source(c: number): void;
  spread(): void;
  /** Frees the field (its arrays are invalid after). */
  free(): void;
}

const SOLID = 1;
const OPEN = 2;

/** Allocates once for the grid; nothing after that allocates. Rules are read only by readAll / readCell. */
export function createFlowField(rules: FlowRules): FlowField {
  const n = rules.n;
  const nn = n * n;
  const w = n + 2;
  const k = createFlowKernel(n);
  // padded by an empty ring: no neighbour step leaves it, the kernel needs no bounds checks
  const readCell = (c: number): void => {
    k.enter[c] = rules.enter(c);
    k.flags[c + 2 * ((c / n) | 0) + w + 1] = (rules.solid(c) ? SOLID : 0) | (rules.open(c) ? OPEN : 0);
  };
  return {
    get dist() {
      return k.dist;
    },
    get next() {
      return k.next;
    },
    readAll(): void {
      const enter = k.enter;
      const flags = k.flags;
      for (let c = 0; c < nn; c++) {
        enter[c] = rules.enter(c);
        flags[c + 2 * ((c / n) | 0) + w + 1] = (rules.solid(c) ? SOLID : 0) | (rules.open(c) ? OPEN : 0);
      }
    },
    readCell,
    reset: k.reset,
    source: k.source,
    spread: k.spread,
    free: k.free,
  };
}
