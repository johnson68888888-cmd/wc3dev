// Multi-source Dijkstra flow field on a grid: distance to the nearest source and the next cell toward it.
import { createMinHeap } from '@wc3dev/core';
import { DIRS8, type GridRules, step8 } from './grid8.ts';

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

/** Allocates once for the grid; reset / source / spread never allocate. */
export function createFlowField(rules: FlowRules): FlowField {
  const nn = rules.n * rules.n;
  const dist = new Float32Array(nn).fill(Number.POSITIVE_INFINITY);
  const next = new Int32Array(nn).fill(-1);
  const heap = createMinHeap(nn * 2);
  const relax = (c: number, d: number): void => {
    const n = rules.n;
    const ix = c % n;
    const iz = (c / n) | 0;
    // whatever stands on a neighbour pays the cost of entering c
    const e = rules.enter(c);
    if (e === Number.POSITIVE_INFINITY) return;
    for (let k = 0; k < 8; k++) {
      const nc = step8(rules, ix, iz, k);
      if (nc < 0 || !rules.open(nc)) continue;
      const nd = d + DIRS8[k][2] * e;
      if (nd < dist[nc]) {
        dist[nc] = nd;
        next[nc] = c;
        heap.push(nd, nc);
      }
    }
  };
  return {
    dist,
    next,
    reset(): void {
      dist.fill(Number.POSITIVE_INFINITY);
      next.fill(-1);
      heap.clear();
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
