// Map grid shared by sim and view: cell occupancy, forest layout, territory, sliding collision. No three / DOM.
import { fbm3, hypot, noise3, rng, smooth, TAU } from '@wc3dev/core';

export const N = 192;
export const HALF = 96;
export const NN = N * N;
/** gBlock values. */
export const CELL = { free: 0, tree: 1, building: 2 } as const;
/** CELL per cell */
export const gBlock = new Uint8Array(NN);
/** building id on the cell, -1 if none */
export const gBld = new Int32Array(NN).fill(-1);
/** tree cell claimed by sawmill id, -1 if none */
export const gClaim = new Int32Array(NN).fill(-1);
/** 255 where the player may build */
export const terrData = new Uint8Array(NN);
/** Bumped by the sim: ver on footprint changes, terrVer on territory, wallVer on any wall change. Views redraw on change. */
export const LAYOUT = { ver: 0, terrVer: 0, wallVer: 0 };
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
/** Moves a body of radius r at (x, z) by (mx, mz), one axis at a time, cancelling an axis that would run it into a
 *  blocked cell (its sides probed at r * 0.7); stays put if it would end blocked from a free start (a building was
 *  placed on it). Reads and writes SLIDE. */
export function slideBody(): void {
  const x = SLIDE[0];
  const z = SLIDE[1];
  const mx = SLIDE[2];
  const mz = SLIDE[3];
  const r = SLIDE[4];
  const side = r * 0.7;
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

export const WORLD_SEED = 2026;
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
/** Forest layout, fixed by WORLD_SEED; the view instances meshes from it. */
export const trees: Tree[] = [];

/** Tree at (x, z)? Consumes `r` only for the lone-tree roll, exactly as the layout was first generated. */
function forestAt(r: () => number, x: number, z: number): boolean {
  const d = hypot(x, z);
  const e = Math.max(Math.abs(x), Math.abs(z));
  const f = fbm3(x * 0.042 + 31, 0, z * 0.042 - 17, 4) + 0.12 * noise3(x * 0.15, 3, z * 0.15);
  let th = 0.16 - 0.1 * smooth(30, 60, d); // a bit denser farther out
  if (d < 21)
    th = 9; // clear camp area
  else if (d < 32) th += (32 - d) * 0.02;
  let tree = f > th;
  if (!tree && d > 24 && r() < 0.012) tree = true; // lone trees
  return tree || e > HALF - 3.5; // map border forest
}
function addTree(r: () => number, c: number, x: number, z: number, pineOdds: number, sRange: number): void {
  gBlock[c] = CELL.tree;
  trees.push({
    x: x + (r() - 0.5) * 0.5,
    z: z + (r() - 0.5) * 0.5,
    c,
    dead: r() >= pineOdds,
    s: 0.62 + r() * sRange,
    rot: r() * TAU,
  });
}
function genForests(): void {
  const r = rng(WORLD_SEED);
  for (let iz = 0; iz < N; iz++) {
    for (let ix = 0; ix < N; ix++) {
      const x = cx2w(ix);
      const z = cx2w(iz);
      if (forestAt(r, x, z)) addTree(r, iz * N + ix, x, z, 0.82, 0.48);
    }
  }
  // guaranteed wood near the camp: four groves 22-28 m out
  for (let k = 0; k < 4; k++) {
    const a = (k * TAU) / 4 + 0.6;
    grove(r, Math.cos(a) * 25, Math.sin(a) * 25);
  }
}
/** A roughly round clump of trees around (gx, gz) on the open cells. */
function grove(r: () => number, gx: number, gz: number): void {
  for (let iz = -4; iz <= 4; iz++) {
    for (let ix = -4; ix <= 4; ix++) {
      if (ix * ix + iz * iz > 14 + r() * 6) continue;
      const c = cellIdx(gx + ix, gz + iz);
      if (c < 0 || gBlock[c]) continue;
      addTree(r, c, cellX(c), cellZ(c), 0.85, 0.45);
    }
  }
}
genForests();
