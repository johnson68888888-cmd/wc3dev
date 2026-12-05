// Multi-source Dijkstra flow field on a grid: distance to the nearest source and the next cell toward it.
import { createMinHeap } from '@wc3dev/core';
import { DX8, DZ8, type GridRules, LEN8 } from './grid8.ts';

export interface FlowRules extends GridRules {
  /** Cost factor of stepping into cell c (Infinity: never); a step costs its length × enter(c). */
  enter(c: number): number;
  /** The field extends to cell c (something can stand there and walk out of it). */
  open(c: number): boolean;
}

export interface FlowField {
  /** Path cost from each cell to the nearest source (Infinity: unreachable). */
  readonly dist: Float32Array;
  /** Next cell toward the nearest source (-1 at sources and unreachable cells). */
  readonly next: Int32Array;
  /** Starts a new field: clears it; then add sources and call spread(). */
  reset(): void;
  source(c: number): void;
  spread(): void;
}

const SOLID = 1;
const OPEN = 2;
// module bindings: imported ones are checked on every access in the hot loop
const DX = DX8;
const DZ = DZ8;
const LEN = LEN8;

/** Neighbour k of cell (ix, iz) that a walker may step to (open, no corner cutting), or -1. */
function stepTo(flags: Uint8Array, n: number, ix: number, iz: number, k: number): number {
  const nx = ix + DX[k];
  const nz = iz + DZ[k];
  if (nx < 0 || nz < 0 || nx >= n || nz >= n) return -1;
  if (k >= 4 && (flags[iz * n + nx] | flags[nz * n + ix]) & SOLID) return -1;
  const nc = nz * n + nx;
  return flags[nc] & OPEN ? nc : -1;
}

/** Allocates once for the grid; reset / source / spread never allocate. reset() reads the rules into arrays. */
export function createFlowField(rules: FlowRules): FlowField {
  const n = rules.n;
  const nn = n * n;
  const dist = new Float32Array(nn).fill(Number.POSITIVE_INFINITY);
  const next = new Int32Array(nn).fill(-1);
  const heap = createMinHeap(nn * 2);
  // the rules cached per cell: the Dijkstra loop below reads only typed arrays
  const enter = new Float64Array(nn);
  const flags = new Uint8Array(nn);
  const relax = (c: number, d: number): void => {
    // whatever stands on a neighbour pays the cost of entering c
    const e = enter[c];
    if (e === Number.POSITIVE_INFINITY) return;
    const ix = c % n;
    const iz = (c / n) | 0;
    for (let k = 0; k < 8; k++) {
      const nc = stepTo(flags, n, ix, iz, k);
      const nd = d + LEN[k] * e;
      if (nc < 0 || nd >= dist[nc]) continue;
      dist[nc] = nd;
      next[nc] = c;
      heap.push(nd, nc);
    }
  };
  return {
    dist,
    next,
    reset(): void {
      dist.fill(Number.POSITIVE_INFINITY);
      next.fill(-1);
      heap.clear();
      for (let c = 0; c < nn; c++) {
        enter[c] = rules.enter(c);
        flags[c] = (rules.solid(c) ? SOLID : 0) | (rules.open(c) ? OPEN : 0);
      }
    },
    source(c: number): void {
      dist[c] = 0;
      heap.push(0, c);
    },
    spread(): void {
      while (heap.size) {
        const c = heap.pop();
        const d = heap.topKey;
        if (d > dist[c]) continue;
        relax(c, d);
      }
    },
  };
}
