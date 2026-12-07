// Connected regions of non-solid grid cells: O(1) "can a walker get from a to b" before running a search; patches
// of equal-keyed cells for map generation.

import { each4 } from './grid-shapes.ts';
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
  let r = 0;
  const visit = (c: number): void => {
    if (id[c] !== UNSEEN) return;
    id[c] = r;
    stack[top++] = c;
  };
  const flood = (c0: number): void => {
    visit(c0);
    while (top) each4(n, stack[--top], visit);
  };
  return {
    id,
    update(): void {
      for (let c = 0; c < id.length; c++) id[c] = rules.solid(c) ? -1 : UNSEEN;
      r = 0;
      for (let c = 0; c < id.length; c++)
        if (id[c] === UNSEEN) {
          flood(c);
          r++;
        }
    },
  };
}

/** 4-connected patches of cells with equal keys: patch id per cell (-1 where key < 0) and each patch's size. */
export interface Patches {
  readonly id: Int32Array;
  readonly size: number[];
}
/** Labels the patches of an n × n grid by `key` (map generation: cliff levels, lakes); allocates. */
export function labelPatches(n: number, key: (c: number) => number): Patches {
  const id = new Int32Array(n * n).fill(UNSEEN);
  const size: number[] = [];
  const stack = new Int32Array(n * n);
  let top = 0;
  let k = 0;
  const visit = (c: number): void => {
    if (id[c] !== UNSEEN || key(c) !== k) return;
    id[c] = size.length;
    stack[top++] = c;
  };
  for (let c0 = 0; c0 < id.length; c0++) {
    if (id[c0] !== UNSEEN) continue;
    k = key(c0);
    if (k < 0) {
      id[c0] = -1;
      continue;
    }
    let count = 0;
    visit(c0);
    for (; top; count++) each4(n, stack[--top], visit);
    size.push(count);
  }
  return { id, size };
}
