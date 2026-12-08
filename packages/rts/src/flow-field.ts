// Multi-source Dijkstra flow field on a grid: distance to the nearest source and the next cell toward it.
import { createBucketQueue } from '@wc3dev/core';
import { DX8, DZ8, type GridRules, LEN8 } from './grid8.ts';

export interface FlowRules extends GridRules {
  /** Cost factor (≥ 1, or Infinity: never) of stepping into cell c; a step costs its length × enter(c). */
  enter(c: number): number;
  /** The field extends to cell c (something can stand there and walk out of it). */
  open(c: number): boolean;
}

export interface FlowField {
  /** Path cost from each cell to the nearest source (Infinity: unreachable). */
  readonly dist: Float32Array;
  /** Next cell toward the nearest source (-1 at sources and unreachable cells). */
  readonly next: Int32Array;
  /** Reads every cell's rules into the field: before the first reset, and after changes not passed to readCell. */
  readAll(): void;
  /** Re-reads cell c's rules after they changed. */
  readCell(c: number): void;
  /** Starts a new field over the rules last read: clears it; then add sources and call spread(). */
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

/** Allocates once for the grid; nothing after that allocates. Rules are read only by readAll / readCell. */
export function createFlowField(rules: FlowRules): FlowField {
  const n = rules.n;
  const nn = n * n;
  const dist = new Float32Array(nn).fill(Number.POSITIVE_INFINITY);
  const next = new Int32Array(nn).fill(-1);
  // every step costs ≥ 1, so whole-number buckets settle cells exactly (Dial's algorithm)
  const heap = createBucketQueue(nn * 2);
  const enter = new Float64Array(nn); // rules cached per cell: the Dijkstra loop reads only typed arrays
  const w = n + 2;
  const flags = new Uint8Array(w * w); // padded by an empty ring: no neighbour step leaves it, no bounds checks
  const [off, pad] = [n, w].map((row) => Int32Array.from(DX, (dx, k) => dx + DZ[k] * row));
  /** Padded cell p's neighbour k is open, and a diagonal step there does not cut past a solid corner. */
  const canStep = (p: number, k: number): boolean =>
    (flags[p + pad[k]] & OPEN) !== 0 && (k < 4 || ((flags[p + DX[k]] | flags[p + DZ[k] * w]) & SOLID) === 0);
  // ties go to the predecessor nearer the source (longer step first), then the lower cell: queue order is moot
  const nearer = (a: number, b: number): boolean => dist[a] < dist[b] || (dist[a] === dist[b] && a < b);
  const relax = (c: number, d: number): void => {
    // whatever stands on a neighbour pays the cost of entering c
    const e = enter[c];
    if (e === Number.POSITIVE_INFINITY) return;
    const p = c + 2 * ((c / n) | 0) + w + 1;
    for (let k = 0; k < 8; k++) {
      if (!canStep(p, k)) continue;
      const nc = c + off[k];
      const nd = Math.fround(d + LEN[k] * e);
      if (nd > dist[nc] || (nd === dist[nc] && !nearer(c, next[nc]))) continue;
      if (nd < dist[nc]) heap.push(nd, nc);
      dist[nc] = nd;
      next[nc] = c;
    }
  };
  const readCell = (c: number): void => {
    enter[c] = rules.enter(c);
    flags[c + 2 * ((c / n) | 0) + w + 1] = (rules.solid(c) ? SOLID : 0) | (rules.open(c) ? OPEN : 0);
  };
  return {
    dist,
    next,
    readAll(): void {
      for (let c = 0; c < nn; c++) readCell(c);
    },
    readCell,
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
