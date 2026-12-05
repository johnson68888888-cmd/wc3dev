// A* on a grid over non-solid cells (8-way, no corner cutting, octile heuristic); allocation-free once created.
import { createMinHeap } from '@wc3dev/core';
import { type GridRules, LEN8, step8 } from './grid8.ts';

export interface GridAStar {
  /** Searches from cell s (which may be solid) to cell t; false when not reached within maxIter cell expansions. */
  search(s: number, t: number, maxIter: number): boolean;
  /** Cells of the last successful search after s up to t, in walking order (cleared first). */
  cells(s: number, t: number, out: number[]): number[];
}

export function createGridAStar(rules: GridRules, heapCapacity = 4096): GridAStar {
  const nn = rules.n * rules.n;
  const g = new Float32Array(nn);
  const from = new Int32Array(nn);
  const seen = new Uint32Array(nn);
  // expanded this search: a cell can sit in the heap several times, only its first pop counts
  const done = new Uint32Array(nn);
  const heap = createMinHeap(heapCapacity);
  let stamp = 1;
  let tx = 0;
  let tz = 0;
  const h = (c: number): number => {
    const dx = Math.abs((c % rules.n) - tx);
    const dz = Math.abs(((c / rules.n) | 0) - tz);
    return Math.max(dx, dz) + 0.414 * Math.min(dx, dz);
  };
  const expand = (c: number, s: number): void => {
    const n = rules.n;
    const ix = c % n;
    const iz = (c / n) | 0;
    for (let k = 0; k < 8; k++) {
      const nc = step8(rules, ix, iz, k);
      if (nc < 0 || (rules.solid(nc) && nc !== s)) continue;
      const ng = g[c] + LEN8[k];
      if (seen[nc] !== stamp || ng < g[nc]) {
        seen[nc] = stamp;
        g[nc] = ng;
        from[nc] = c;
        heap.push(ng + h(nc), nc);
      }
    }
  };
  return {
    search(s: number, t: number, maxIter: number): boolean {
      stamp++;
      heap.clear();
      tx = t % rules.n;
      tz = (t / rules.n) | 0;
      g[s] = 0;
      from[s] = -1;
      seen[s] = stamp;
      heap.push(h(s), s);
      for (let it = 0; heap.size && it < maxIter; ) {
        const c = heap.pop();
        if (c === t) return true;
        if (done[c] === stamp) continue;
        done[c] = stamp;
        expand(c, s);
        it++;
      }
      return false;
    },
    cells(s: number, t: number, out: number[]): number[] {
      out.length = 0;
      for (let c = t; c !== -1 && c !== s; c = from[c]) out.push(c);
      return out.reverse();
    },
  };
}
