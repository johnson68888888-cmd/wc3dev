// Connected regions of non-solid grid cells: O(1) "can a walker get from a to b" before running a search.
import type { GridRules } from './grid8.ts';

export interface GridRegions {
  /** Region of each cell (-1: solid). Two cells in the same region reach each other; others never do. */
  readonly id: Int32Array;
  /** Relabels every cell in O(cells); call after solid cells change. */
  update(): void;
}

const UNSEEN = -2;

/**
 * Labels 4-connected non-solid cells: a diagonal step needs both side cells free (step8), so 4-connectivity is
 * exactly what 8-way walkers can reach. Allocates once.
 */
export function createGridRegions(rules: GridRules): GridRegions {
  const n = rules.n;
  const id = new Int32Array(n * n);
  const stack = new Int32Array(n * n);
  let top = 0;
  const visit = (c: number, r: number): void => {
    if (id[c] !== UNSEEN) return;
    id[c] = r;
    stack[top++] = c;
  };
  const flood = (c0: number, r: number): void => {
    visit(c0, r);
    while (top) {
      const c = stack[--top];
      const ix = c % n;
      if (ix > 0) visit(c - 1, r);
      if (ix < n - 1) visit(c + 1, r);
      if (c >= n) visit(c - n, r);
      if (c < n * n - n) visit(c + n, r);
    }
  };
  return {
    id,
    update(): void {
      for (let c = 0; c < id.length; c++) id[c] = rules.solid(c) ? -1 : UNSEEN;
      let r = 0;
      for (let c = 0; c < id.length; c++) if (id[c] === UNSEEN) flood(c, r++);
    },
  };
}
