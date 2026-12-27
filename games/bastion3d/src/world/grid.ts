// Map grid shared by sim and view: map spec and size, cell occupancy, levels and heights, the forest list, territory,
// sliding collision. No three / DOM; map-gen.ts lays a map out.
import { DEFAULT_MAP, MAP_SIZES, type MapSpec } from '../data/map.ts';
import { E, EV } from '../sim/events.ts';

// Map dimensions and per-cell arrays: replaced by allocGrid (live bindings; hot code binds them to locals per call).
/** Cells per map edge (1 m each); HALF = N / 2; NN = N * N. */
export let N = 0;
export let HALF = 0;
export let NN = 0;
/** gBlock values. */
export const CELL = { free: 0, tree: 1, building: 2, water: 3, cliff: 4, site: 5 } as const;
/** CELL per cell */
export let gBlock = new Uint8Array(0);
/** building id on the cell, -1 if none */
/** Only allied movement ignores these otherwise solid building cells. */
export let gGate = new Uint8Array(0);
export let gBld = new Int32Array(0);
/** tree cell claimed by sawmill id, -1 if none */
export let gClaim = new Int32Array(0);
/** wood already taken from the tree on the cell by its sawmill (0 = untouched; felled at BLD_RULES.woodPerTree) */
export let gCut = new Uint16Array(0);
/** burn timer per cell, in FIRE.tick units (0 = not burning; fire-spread.ts) */
export let gFire = new Uint8Array(0);
/** gFire read four cells at a time to skip empty words; reassigned with gFire (NN % 4 === 0, tested). */
export let gFireWords = new Uint32Array(0);
/** one bit per faction holding the cell (sim/faction.ts terrBit): rings (territory.ts) and spreading ground (rot.ts) */
export let terrData = new Uint8Array(0);
/** game time until which fire keeps spreading ground off the cell (buildings/rot.ts; 0: free) */
export let gRotBlock = new Float32Array(0);
/** cliff level per cell (0 low ground, water) */
export let gLevel = new Uint8Array(0);
/** 1 on the wide passages joined to the camp (the cell and its 8 neighbours free of trees, water and cliffs;
 *  wide-paths.ts), where fat zombies and the boss fit */
export let gWide = new Uint8Array(0);
/** ground height at the cell, m: level × RELIEF.step, between on ramps, below 0 under water */
export let gHeight = new Float32Array(0);
/** The map on the grid now. */
export const MAP: { -readonly [K in keyof MapSpec]: MapSpec[K] } = { ...DEFAULT_MAP };
/** Camp / Command Centre world spawn coordinates (whole integers; planned per map in map-gen.ts). */
export const CAMP = { x: 0, z: 0 };
/** Bumped by the sim: ver on footprint changes, terrVer on territory, wallVer when walls are replaced wholesale
 *  (upgraded, loaded, new game; single walls placed or destroyed go through `wallTouched`), mapVer on a new map
 *  (genMap), cutVer when remaining wood changes. Views redraw then. */
export const LAYOUT = { ver: 0, terrVer: 0, wallVer: 0, mapVer: 0, cutVer: 0, reused: -1 };
/** Ids of walls whose hp, progress or existence (placed, destroyed) changed, a ring: entry k at ids[k % length], n
 *  written so far. The wall view redraws entries since the n it last saw (all walls when it fell more than a ring
 *  behind); not hashed. */
export const WALL_TOUCHED = { ids: new Int32Array(4096), n: 0 };
/** Records that wall `id` changed (hp, construction progress, placed, destroyed). */
export function wallTouched(id: number): void {
  const t = WALL_TOUCHED;
  t.ids[t.n % t.ids.length] = id;
  t.n++;
}
/** Flow field upkeep: recompute when dirty (layout changed); soft = wall hp changed, recompute soon. */
export const FLOW = { dirty: true, last: -1, soft: false, softT: 0 };
/**
 * Wall `id` gained or lost hp: its model redraws and the zombie flow field re-reads the wall cost (it depends on hp).
 */
export function wallHpChanged(id: number): void {
  wallTouched(id);
  FLOW.soft = true;
}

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
/** Cell (ix, iz) (whole cells from the map's corner) is off the map or not free. Integer arguments: hot callers that
 *  V8 may not inline pass no doubles (zombie-step.ts move). */
export const hordeBlocked = (ix: number, iz: number): boolean =>
  blockedCell(ix, iz) && !(inMap(ix, iz) && gGate[iz * N + ix] === 2);
export const blockedCell = (ix: number, iz: number): boolean =>
  ix < 0 || iz < 0 || ix >= N || iz >= N || gBlock[iz * N + ix] !== FREE;
export const blockedAt = (x: number, z: number): boolean => {
  const c = cellIdx(x, z);
  return c < 0 || gBlock[c] !== FREE;
};
export const bodyBlocked = (x: number, z: number, ally: boolean, colony = false): boolean =>
  closedCell(Math.floor(x + HALF), Math.floor(z + HALF), ally, colony);
/** By whole cells from the map's corner, so that no double crosses a call V8 does not inline. */
function closedCell(ix: number, iz: number, ally: boolean, colony: boolean): boolean {
  if (!inMap(ix, iz)) return true;
  const c = iz * N + ix;
  return gBlock[c] !== FREE && (colony ? gGate[c] !== 2 : !ally || gGate[c] !== 1);
}
/** slideBody's input [x, z, mx, mz, r] and output [x, z]: a typed array, so no double crosses the call (a call V8
 *  does not inline boxes them; docs/rules/performance.md). zombie-step.ts inlines the same slide by hand. */
export const SLIDE = new Float64Array(5);
/** A sliding body probes blocked cells at its sides, this fraction of its radius off its centre line. */
export const SLIDE_SIDE = 0.7;
/** Moves a body of radius r at (x, z) by (mx, mz), one axis at a time, cancelling an axis that would run it into a
 *  blocked cell (its sides probed at r * SLIDE_SIDE); stays put if it would end blocked from a free start (a
 *  building was placed on it). Reads and writes SLIDE. */
export function slideBody(ally = false): void {
  const x = SLIDE[0];
  const z = SLIDE[1];
  const mx = SLIDE[2];
  const mz = SLIDE[3];
  const r = SLIDE[4];
  const side = r * SLIDE_SIDE;
  let nx = x + mx;
  const ex = Math.floor(nx + Math.sign(mx) * r + HALF);
  if (closedCell(ex, Math.floor(z + side + HALF), ally, false)) nx = x;
  else if (closedCell(ex, Math.floor(z - side + HALF), ally, false)) nx = x;
  let nz = z + mz;
  const ez = Math.floor(nz + Math.sign(mz) * r + HALF);
  if (closedCell(Math.floor(nx + side + HALF), ez, ally, false)) nz = z;
  else if (closedCell(Math.floor(nx - side + HALF), ez, ally, false)) nz = z;
  if (bodyBlocked(nx, nz, ally) && !bodyBlocked(x, z, ally)) {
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
/** Forest layout of the map (map-gen.ts); the view instances meshes from it. */
export const trees: Tree[] = [];
/** Cell -> index in `trees` (-1 if none), rebuilt lazily on mismatch so fellTree is O(1). */
let treePos = new Int32Array(0);

export function treeIdxOf(c: number): number {
  const k = treePos[c];
  if (k >= 0 && k < trees.length && trees[k].c === c) return k;
  treePos.fill(-1);
  for (let i = 0; i < trees.length; i++) treePos[trees[i].c] = i;
  return treePos[c];
}

/** A felled pine waiting to regrow (tree-regrow.ts): `stage` 0 stump, 1 sapling; due at game time `at`. */
export interface Stump {
  c: number;
  at: number;
  stage: 0 | 1;
  burnt: boolean;
  x: number;
  z: number;
  s: number;
  rot: number;
}

/** Trees felled since the map was laid out: the grid no longer matches its spec until genMap runs again. `cells`:
 *  cells felled since the flow field last re-read them (flow.ts drains it). `fresh`: stumps not yet scheduled;
 *  `queue`: scheduled stumps and saplings, ordered by `at` (tree-regrow.ts). */
export const TREE_FELLS = { felled: 0, cells: [] as number[], fresh: [] as Stump[], queue: [] as Stump[] };

/** Drops the trees standing on the felled cells, in place and keeping the order of the rest. */
export function dropTrees(felled: ReadonlySet<number>): void {
  let n = 0;
  for (let i = 0; i < trees.length; i++) if (!felled.has(trees[i].c)) trees[n++] = trees[i];
  trees.length = n;
  treePos.fill(-1);
}

/** Fells the tree standing on cell c at run time, falling toward angle `yaw` (dx = cos, dz = sin): the cell turns
 *  free, the layout and flow field refresh, and a treeFelled event (v = yaw) lets the view play the fall. No tree on
 *  the cell (already felled): nothing happens. A living pine leaves a stump that regrows unless `regrow` is false. */
export function fellTree(c: number, yaw = 0, burnt = false, regrow = true): void {
  if (c < 0 || c >= NN || gBlock[c] !== CELL.tree) return;
  const idx = treeIdxOf(c);
  const t = idx >= 0 ? trees[idx] : undefined;
  if (regrow && t && !t.dead) TREE_FELLS.fresh.push({ c, at: 0, stage: 0, burnt, x: t.x, z: t.z, s: t.s, rot: t.rot });
  gBlock[c] = CELL.free;
  gFire[c] = 0;
  TREE_FELLS.felled++;
  TREE_FELLS.cells.push(c);
  removePine(c, idx);
  LAYOUT.ver++;
  FLOW.dirty = true;
  EV.emit(E.treeFelled, cellX(c), 0, cellZ(c), yaw, c);
}

/** Update just the standing rows, also used by the presentation thread after the grid arrives. */
export function removePine(c: number, idx = treeIdxOf(c)): void {
  if (idx < 0) return;
  const last = trees.pop() as Tree;
  if (idx < trees.length) {
    trees[idx] = last;
    treePos[last.c] = idx;
  }
  treePos[c] = -1;
}

/** Same spec as the map on the grid now? */
export const isMap = (m: MapSpec): boolean =>
  m.start === MAP.start && (Object.keys(MAP) as (keyof MapSpec)[]).every((k) => m[k] === MAP[k]);

/** Sizes the grid for `m` with every cell free and level, no trees (map-gen.ts lays the map out). */
export function allocGrid(m: MapSpec): void {
  if (m.start === undefined) delete MAP.start;
  Object.assign(MAP, m);
  CAMP.x = 0;
  CAMP.z = 0;
  N = MAP_SIZES[m.size];
  HALF = N / 2;
  NN = N * N;
  gBlock = new Uint8Array(NN);
  gGate = new Uint8Array(NN);
  gBld = new Int32Array(NN).fill(-1);
  gClaim = new Int32Array(NN).fill(-1);
  gCut = new Uint16Array(NN);
  gFire = new Uint8Array(NN);
  gFireWords = new Uint32Array(gFire.buffer, 0, NN >> 2);
  terrData = new Uint8Array(NN);
  gRotBlock = new Float32Array(NN);
  gLevel = new Uint8Array(NN);
  gWide = new Uint8Array(NN);
  gHeight = new Float32Array(NN);
  treePos = new Int32Array(NN);
  replant([]);
}
/** Puts `forest` in place of the trees and forgets every felling. */
export function replant(forest: readonly Tree[]): void {
  treePos.fill(-1);
  trees.length = 0;
  for (const t of forest) trees.push(t);
  TREE_FELLS.felled = 0;
  TREE_FELLS.cells.length = 0;
  TREE_FELLS.fresh.length = 0;
  TREE_FELLS.queue.length = 0;
}
