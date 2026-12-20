// Forest layout of a new map (numbers: data/map.ts): seeded noise woods, lone trees, the solid edge, groves near
// the camp; trails into open ground the trees cut off. Only free cells outside the kept-clear mask (ramps) grow
// trees. No three / DOM.
import { hypot, rng, smooth, TAU } from '@wc3dev/core';
import { fbmGrid } from '@wc3dev/kernels';
import { each4, labelPatches } from '@wc3dev/rts/sim';
import { FOREST, GROVES, TREE_DENSITY } from '../data/map.ts';
import { CAMP, CELL, cellIdx, cellX, cellZ, dropTrees, gBlock, HALF, MAP, N, NN, trees } from '../world/grid.ts';

/** Layout noise of every cell for the seed's patch (ox, oz) of it. */
function layoutNoise(ox: number, oz: number): Float64Array {
  const F = FOREST;
  const f = fbmGrid(N, ox, oz, 0, F.freq, F.octaves);
  // one octave of fbm is half the noise itself
  const detail = fbmGrid(N, ox, oz, 3, F.detailFreq, 1);
  for (let c = 0; c < NN; c++) f[c] += F.detail * (2 * detail[c]);
  return f;
}

/** Tree at (x, z), where the layout noise is `f`? Consumes `r` only for the lone-tree roll. */
function forestAt(r: () => number, f: number, x: number, z: number): boolean {
  const F = FOREST;
  const D = TREE_DENSITY[MAP.trees];
  const d = hypot(x - CAMP.x, z - CAMP.z);
  const e = Math.max(Math.abs(x), Math.abs(z));
  const freePick = MAP.spawn === 'pick';
  let th = F.threshold + D.thShift - F.denser * (freePick ? 0.35 : smooth(F.denseFrom, F.denseTo, d));
  if (freePick) {
    if (d < 4) th = Number.POSITIVE_INFINITY;
  } else if (d < F.clearR) th = Number.POSITIVE_INFINITY;
  else if (d < F.edgeR) th += (F.edgeR - d) * F.edgeRamp;
  let tree = f > th;
  if (!tree && d > (freePick ? 4 : F.loneFrom) && r() < F.loneOdds * D.loneMul) tree = true;
  return tree || e > HALF - F.border;
}
function addTree(r: () => number, c: number, x: number, z: number, pineOdds: number, sRange: number): void {
  gBlock[c] = CELL.tree;
  trees.push({
    x: x + (r() - 0.5) * FOREST.jitter,
    z: z + (r() - 0.5) * FOREST.jitter,
    c,
    dead: r() >= pineOdds,
    s: FOREST.minScale + r() * sRange,
    rot: r() * TAU,
  });
}
// Same footprints, seed and draw order. Young trees line clearings, older crowns cluster in the interior.
function varyCanopy(): void {
  for (const t of trees) {
    if (t.dead) continue;
    const c = t.c;
    const shade = Math.sin(t.x * 0.26 + t.z * 0.17) + Math.cos(t.z * 0.36 - t.x * 0.11);
    const edge =
      gBlock[c - 1] === CELL.free ||
      gBlock[c + 1] === CELL.free ||
      gBlock[c - N] === CELL.free ||
      gBlock[c + N] === CELL.free;
    const height = t.s + shade * FOREST.groveShift;
    t.s = Math.max(
      FOREST.minScale * FOREST.fringeScale,
      Math.min(FOREST.minScale + FOREST.scaleRange, height) * (edge ? FOREST.fringeScale : 1),
    );
  }
}
/** Grows the map's forest on free cells where `keep` is 0. */
export function genForests(keep: Uint8Array): void {
  const r = rng(MAP.seed);
  const f = layoutNoise(r() * 512, r() * 512);
  for (let iz = 0; iz < N; iz++) {
    for (let ix = 0; ix < N; ix++) {
      const c = iz * N + ix;
      if (gBlock[c] !== CELL.free || keep[c]) continue;
      const x = cellX(c);
      const z = cellZ(c);
      if (forestAt(r, f[c], x, z)) addTree(r, c, x, z, FOREST.pineOdds, FOREST.scaleRange);
    }
  }
  const D = TREE_DENSITY[MAP.trees];
  for (let k = 0; k < D.groves; k++) {
    const a = (k * TAU) / D.groves + GROVES.angle;
    grove(r, keep, CAMP.x + Math.cos(a) * GROVES.r, CAMP.z + Math.sin(a) * GROVES.r, D.r2Mul);
  }
  varyCanopy();
}
/** A roughly round clump of trees around (gx, gz) on the open cells. */
function grove(r: () => number, keep: Uint8Array, gx: number, gz: number, r2Mul: number): void {
  const span = r2Mul > 1 ? 5 : 4;
  for (let iz = -span; iz <= span; iz++) {
    for (let ix = -span; ix <= span; ix++) {
      if (ix * ix + iz * iz > GROVES.r2 * r2Mul + r() * GROVES.r2Vary * r2Mul) continue;
      const c = cellIdx(gx + ix, gz + iz);
      if (c < 0 || gBlock[c] || keep[c]) continue;
      addTree(r, c, cellX(c), cellZ(c), GROVES.pineOdds, GROVES.scaleRange);
    }
  }
}

/** Fells the fewest trees that join every open pocket over FOREST.pocket cells to the camp's ground: each
 *  pocket's first cell reached from the camp traces its trail back. */
export function openPockets(): void {
  const { id, size } = labelPatches(N, (c) => (gBlock[c] === CELL.free ? 0 : -1));
  const home = id[cellIdx(CAMP.x, CAMP.z)];
  const prev = trails(id, home);
  const first = new Map<number, number>();
  for (let i = 0; i < prev.reached; i++) {
    const c = prev.order[i];
    const p = id[c];
    if (p >= 0 && p !== home && size[p] > FOREST.pocket && !first.has(p)) first.set(p, c);
  }
  const felled = new Set<number>();
  for (const end of first.values())
    for (let c = end; c >= 0; c = prev.from[c])
      if (gBlock[c] === CELL.tree) {
        gBlock[c] = CELL.free;
        felled.add(c);
      }
  if (felled.size) dropTrees(felled);
}

/** 0-1 BFS from the camp's patch over free (cost 0) and tree (cost 1) cells: the cells in the order reached, and
 *  where each was reached from (-1: the camp, -2: never). */
function trails(id: Int32Array, home: number): { order: Int32Array; reached: number; from: Int32Array } {
  const from = new Int32Array(NN).fill(-2);
  const queue = new Int32Array(2 * NN + 2);
  const order = new Int32Array(NN);
  let reached = 0;
  let head = NN;
  let tail = NN;
  for (let c = 0; c < NN; c++)
    if (id[c] === home) {
      from[c] = -1;
      queue[tail++] = c;
    }
  let at = 0;
  const step = (o: number): void => {
    const b = gBlock[o];
    if (from[o] !== -2 || (b !== CELL.free && b !== CELL.tree)) return;
    from[o] = at;
    if (b === CELL.free) queue[--head] = o;
    else queue[tail++] = o;
  };
  while (head < tail) {
    at = queue[head++];
    order[reached++] = at;
    each4(N, at, step);
  }
  return { order, reached, from };
}
