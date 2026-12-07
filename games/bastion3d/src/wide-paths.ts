// Wide passages of a new map: cells a fat zombie or the boss walks through, joined to the camp; trees are felled so
// every spawn side and every larger clearing has one. Zombies spawn and the flow field steers on them. No three / DOM.
import { createBucketQueue } from '@wc3dev/core';
import { DIRS4, each4, labelPatches, someAround } from '@wc3dev/rts/sim';
import { WAVE_DEF } from './data/game.ts';
import { FOREST, WIDE } from './data/map.ts';
import { CELL, cellIdx, cellX, cellZ, gBlock, gWide, HALF, N, NN, trees } from './grid.ts';

/** Cell c and its 8 neighbours lie on the map and none is water or a cliff (trees can be felled). */
function clearable(c: number): boolean {
  const ix = c % N;
  const iz = (c / N) | 0;
  if (ix < 1 || iz < 1 || ix > N - 2 || iz > N - 2) return false;
  return !someAround(N, c, (o) => gBlock[o] === CELL.water || gBlock[o] === CELL.cliff);
}
/** Cell c and its 8 neighbours are on the map and free of trees, water and cliffs (buildings come and go). */
const roomy = (c: number): boolean => clearable(c) && !someAround(N, c, (o) => gBlock[o] === CELL.tree);
/** Trees in the 3 × 3 block around c. */
function treesAround(c: number): number {
  let n = 0;
  someAround(N, c, (o) => {
    if (gBlock[o] === CELL.tree) n++;
    return false;
  });
  return n;
}

/** Fills gWide: 1 on roomy cells joined to the camp's roomy ground through roomy cells, else 0. */
function markWide(): void {
  const { id } = labelPatches(N, (c) => (roomy(c) ? 0 : -1));
  const home = id[cellIdx(0, 0)];
  for (let c = 0; c < NN; c++) gWide[c] = home >= 0 && id[c] === home ? 1 : 0;
}

/** Map side k's wave spawn band (waves.ts) holds cell c. */
export function inSideBand(k: number, c: number): boolean {
  const [sx, sz] = DIRS4[k];
  const x = cellX(c);
  const z = cellZ(c);
  const along = x * sx + z * sz;
  const e = WAVE_DEF.edge;
  return along > HALF - e.inner && along < HALF - e.outer && Math.abs(x * sz - z * sx) < HALF - e.side;
}

/** Where a wide passage must reach: each spawn side without one yet, each roomy clearing over FOREST.pocket cells
 *  apart from the camp's. Returns a target group per cell (-1: none). */
function targets(): Int32Array {
  const group = new Int32Array(NN).fill(-1);
  const { id, size } = labelPatches(N, (c) => (roomy(c) ? 0 : -1));
  for (let c = 0; c < NN; c++) if (id[c] >= 0 && !gWide[c] && size[id[c]] > FOREST.pocket) group[c] = 4 + id[c];
  for (let k = 0; k < 4; k++) if (!sideReached(k)) for (let c = 0; c < NN; c++) if (inSideBand(k, c)) group[c] = k;
  return group;
}
/** Some wide cell lies in side k's spawn band. */
function sideReached(k: number): boolean {
  for (let c = 0; c < NN; c++) if (gWide[c] && inSideBand(k, c)) return true;
  return false;
}

/** Dijkstra from the wide ground over clearable cells, a step costing 1 + WIDE.treeCost per tree in its block:
 *  where each cell was reached from (-1: start, -2: never) and each target group's first cell reached. */
function search(group: Int32Array): { from: Int32Array; firsts: number[] } {
  const from = new Int32Array(NN).fill(-2);
  const dist = new Float32Array(NN).fill(Number.POSITIVE_INFINITY);
  const q = createBucketQueue(NN, 9 * WIDE.treeCost + 2);
  for (let c = 0; c < NN; c++)
    if (gWide[c]) {
      from[c] = -1;
      dist[c] = 0;
      q.push(0, c);
    }
  const firsts: number[] = [];
  const seen = new Set<number>();
  let at = 0;
  const step = (o: number): void => {
    if (!clearable(o)) return;
    const d = dist[at] + 1 + WIDE.treeCost * treesAround(o);
    if (d >= dist[o]) return;
    dist[o] = d;
    from[o] = at;
    q.push(d, o);
  };
  while (q.size) {
    at = q.pop();
    if (q.topKey > dist[at]) continue;
    const g = group[at];
    if (g >= 0 && !seen.has(g)) {
      seen.add(g);
      firsts.push(at);
    }
    each4(N, at, step);
  }
  return { from, firsts };
}

/** Fells the trees around every cell from each target's first cell back to the wide ground, then marks gWide. */
export function openWidePaths(): void {
  markWide();
  const { from, firsts } = search(targets());
  const felled = new Set<number>();
  const fell = (o: number): boolean => {
    if (gBlock[o] === CELL.tree) {
      gBlock[o] = CELL.free;
      felled.add(o);
    }
    return false;
  };
  for (const end of firsts) for (let c = end; c >= 0; c = from[c]) someAround(N, c, fell);
  if (felled.size) trees.splice(0, trees.length, ...trees.filter((t) => !felled.has(t.c)));
  markWide();
}
