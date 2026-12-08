// Connected regions of non-solid grid cells: O(1) "can a walker get from a to b" before running a search; patches
// of equal-keyed cells for map generation.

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
  const nn = rules.n * rules.n;
  const id = new Int32Array(nn);
  const keys = new Int32Array(nn);
  const stack = new Int32Array(nn);
  const sizes: number[] = [];
  return {
    id,
    update(): void {
      for (let c = 0; c < nn; c++) keys[c] = rules.solid(c) ? -1 : 0;
      sizes.length = 0;
      labelKeys(rules.n, keys, id, stack, sizes);
    },
  };
}

/** 4-connected patches of cells with equal keys: patch id per cell (-1 where key < 0) and each patch's size. */
export interface Patches {
  readonly id: Int32Array;
  readonly size: number[];
}
/** Floods the 4-connected cells around c0 whose key is k, labelling them p; returns how many. */
function flood(n: number, keys: Int32Array, id: Int32Array, stack: Int32Array, c0: number, p: number): number {
  const k = keys[c0];
  const last = n * n - n;
  id[c0] = p;
  stack[0] = c0;
  let top = 1;
  let count = 0;
  for (; top; count++) {
    const c = stack[--top];
    const ix = c % n;
    if (ix > 0 && id[c - 1] === UNSEEN && keys[c - 1] === k) {
      id[c - 1] = p;
      stack[top++] = c - 1;
    }
    if (ix < n - 1 && id[c + 1] === UNSEEN && keys[c + 1] === k) {
      id[c + 1] = p;
      stack[top++] = c + 1;
    }
    if (c >= n && id[c - n] === UNSEEN && keys[c - n] === k) {
      id[c - n] = p;
      stack[top++] = c - n;
    }
    if (c < last && id[c + n] === UNSEEN && keys[c + n] === k) {
      id[c + n] = p;
      stack[top++] = c + n;
    }
  }
  return count;
}

/** Labels the 4-connected equal-keyed patches of `keys` in scan order (id -1 where key < 0); pushes patch sizes. */
function labelKeys(n: number, keys: Int32Array, id: Int32Array, stack: Int32Array, size: number[]): void {
  id.fill(UNSEEN);
  for (let c0 = 0; c0 < id.length; c0++) {
    if (id[c0] !== UNSEEN) continue;
    if (keys[c0] < 0) id[c0] = -1;
    else size.push(flood(n, keys, id, stack, c0, size.length));
  }
}

/** Labels the patches of an n × n grid by `key` (map generation: cliff levels, lakes); allocates. */
export function labelPatches(n: number, key: (c: number) => number): Patches {
  const keys = new Int32Array(n * n);
  for (let c = 0; c < keys.length; c++) keys[c] = key(c);
  const id = new Int32Array(n * n);
  const size: number[] = [];
  labelKeys(n, keys, id, new Int32Array(n * n), size);
  return { id, size };
}
