// Map grid shared by sim and view: map size and seed, cell occupancy, forest layout (numbers: data/map.ts),
// territory, sliding collision. No three / DOM.
import { fbm3, hypot, noise3, rng, smooth, TAU } from '@wc3dev/core';
import { DEFAULT_MAP, FOREST, GROVES, MAP_SIZES, type MapSpec } from './data/map.ts';

// Map dimensions and per-cell arrays: replaced by genMap (live bindings; hot code binds them to locals per call).
/** Cells per map edge (1 m each); HALF = N / 2; NN = N * N. */
export let N = 0;
export let HALF = 0;
export let NN = 0;
/** gBlock values. */
export const CELL = { free: 0, tree: 1, building: 2 } as const;
/** CELL per cell */
export let gBlock = new Uint8Array(0);
/** building id on the cell, -1 if none */
export let gBld = new Int32Array(0);
/** tree cell claimed by sawmill id, -1 if none */
export let gClaim = new Int32Array(0);
/** 255 where the player may build */
export let terrData = new Uint8Array(0);
/** The map on the grid now. */
export const MAP: { -readonly [K in keyof MapSpec]: MapSpec[K] } = { ...DEFAULT_MAP };
/** Bumped by the sim: ver on footprint changes, terrVer on territory, wallVer on any wall change, mapVer on a new
 *  map (genMap); views redraw then. */
export const LAYOUT = { ver: 0, terrVer: 0, wallVer: 0, mapVer: 0 };
/** Flow field upkeep: recompute when dirty (layout changed); soft = wall hp changed, recompute soon. */
export const FLOW = { dirty: true, last: -1, soft: false, softT: 0 };

// module constant for blockedAt, called per zombie several times a step (docs/rules/performance.md)
const { free: FREE } = CELL;

export const cellIdx = (x: number, z: number): number => {
  const ix = Math.floor(x + HALF);
  const iz = Math.floor(z + HALF);
  return ix < 0 || iz < 0 || ix >= N || iz >= N ? -1 : iz * N + ix;
};
const cx2w = (i: number): number => i - HALF + 0.5;
/** World x / z of cell c's centre. */
export const cellX = (c: number): number => cx2w(c % N);
export const cellZ = (c: number): number => cx2w((c / N) | 0);
export const inMap = (ix: number, iz: number): boolean => ix >= 0 && iz >= 0 && ix < N && iz < N;
export const blockedAt = (x: number, z: number): boolean => {
  const c = cellIdx(x, z);
  return c < 0 || gBlock[c] !== FREE;
};
/** slideBody's input [x, z, mx, mz, r] and output [x, z]: a typed array, so no double crosses the call (a call V8
 *  does not inline boxes them; docs/rules/performance.md). zombie-step.ts inlines the same slide by hand. */
export const SLIDE = new Float64Array(5);
/** A sliding body probes blocked cells at its sides, this fraction of its radius off its centre line. */
export const SLIDE_SIDE = 0.7;
/** Moves a body of radius r at (x, z) by (mx, mz), one axis at a time, cancelling an axis that would run it into a
 *  blocked cell (its sides probed at r * SLIDE_SIDE); stays put if it would end blocked from a free start (a
 *  building was placed on it). Reads and writes SLIDE. */
export function slideBody(): void {
  const x = SLIDE[0];
  const z = SLIDE[1];
  const mx = SLIDE[2];
  const mz = SLIDE[3];
  const r = SLIDE[4];
  const side = r * SLIDE_SIDE;
  let nx = x + mx;
  const ex = nx + Math.sign(mx) * r;
  if (blockedAt(ex, z + side) || blockedAt(ex, z - side)) nx = x;
  let nz = z + mz;
  const ez = nz + Math.sign(mz) * r;
  if (blockedAt(nx + side, ez) || blockedAt(nx - side, ez)) nz = z;
  if (blockedAt(nx, nz) && !blockedAt(x, z)) {
    nx = x;
    nz = z;
  }
  SLIDE[0] = nx;
  SLIDE[1] = nz;
}

export interface Tree {
  x: number;
  z: number;
  /** cell index */
  c: number;
  /** a bare dead tree, else a pine */
  dead: boolean;
  /** scale, yaw */
  s: number;
  rot: number;
}
/** Forest layout of the map (genMap); the view instances meshes from it. */
export const trees: Tree[] = [];

/** Tree at (x, z)? Consumes `r` only for the lone-tree roll, exactly as the layout was first generated. */
function forestAt(r: () => number, x: number, z: number): boolean {
  const F = FOREST;
  const d = hypot(x, z);
  const e = Math.max(Math.abs(x), Math.abs(z));
  // the offsets only pick a patch of noise, like a seed
  const f =
    fbm3(x * F.freq + 31, 0, z * F.freq - 17, F.octaves) + F.detail * noise3(x * F.detailFreq, 3, z * F.detailFreq);
  let th = F.threshold - F.denser * smooth(F.denseFrom, F.denseTo, d);
  if (d < F.clearR) th = Number.POSITIVE_INFINITY;
  else if (d < F.edgeR) th += (F.edgeR - d) * F.edgeRamp;
  let tree = f > th;
  if (!tree && d > F.loneFrom && r() < F.loneOdds) tree = true;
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
function genForests(): void {
  const r = rng(MAP.seed);
  for (let iz = 0; iz < N; iz++) {
    for (let ix = 0; ix < N; ix++) {
      const x = cx2w(ix);
      const z = cx2w(iz);
      if (forestAt(r, x, z)) addTree(r, iz * N + ix, x, z, FOREST.pineOdds, FOREST.scaleRange);
    }
  }
  for (let k = 0; k < GROVES.count; k++) {
    const a = (k * TAU) / GROVES.count + GROVES.angle;
    grove(r, Math.cos(a) * GROVES.r, Math.sin(a) * GROVES.r);
  }
}
/** A roughly round clump of trees around (gx, gz) on the open cells. */
function grove(r: () => number, gx: number, gz: number): void {
  // ±4 cells: one roll per cell of this square, so widening it would move every later tree
  for (let iz = -4; iz <= 4; iz++) {
    for (let ix = -4; ix <= 4; ix++) {
      if (ix * ix + iz * iz > GROVES.r2 + r() * GROVES.r2Vary) continue;
      const c = cellIdx(gx + ix, gz + iz);
      if (c < 0 || gBlock[c]) continue;
      addTree(r, c, cellX(c), cellZ(c), GROVES.pineOdds, GROVES.scaleRange);
    }
  }
}
/** Same spec as the map on the grid now? */
export const isMap = (m: MapSpec): boolean => m.seed === MAP.seed && m.size === MAP.size;

/** Lays out a new map: sizes the grid for `m` and grows its forest; every cell is tree or free. */
export function genMap(m: MapSpec): void {
  Object.assign(MAP, m);
  N = MAP_SIZES[m.size];
  HALF = N / 2;
  NN = N * N;
  gBlock = new Uint8Array(NN);
  gBld = new Int32Array(NN).fill(-1);
  gClaim = new Int32Array(NN).fill(-1);
  terrData = new Uint8Array(NN);
  trees.length = 0;
  genForests();
  LAYOUT.mapVer++;
}
genMap(DEFAULT_MAP);
