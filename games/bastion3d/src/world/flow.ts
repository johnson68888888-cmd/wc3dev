// Zombie flow field (multi-source Dijkstra from player buildings) and A* for soldiers, on @wc3dev/rts grids.
import { hypot } from '@wc3dev/core';
import { MarchGrid } from '@wc3dev/kernels';
import { createFlowField, createGridAStar, createGridRegions, nearestOpen } from '@wc3dev/rts/sim';
import { BLD, type Building } from '../buildings/buildings.ts';
import { SOLDIER } from '../data/units.ts';
import { FLOW_DEF } from '../data/zombies.ts';
import { FLOW_F, HUMAN, isAlly, isEnemy } from '../sim/faction.ts';
import { gDomain } from './domain-ground.ts';
import {
  bodyBlocked,
  CELL,
  cellIdx,
  cellX,
  cellZ,
  FLOW,
  gBld,
  gBlock,
  gGate,
  gWide,
  LAYOUT,
  N,
  TREE_FELLS,
} from './grid.ts';

// module constants for the per-cell rules (docs/rules/performance.md)
const { building: BUILDING, free: FREE } = CELL;

/** A soldier path: world-space waypoints. */
export type Path = [number, number][];

/** Any building, wall or tree cell blocks soldiers and corner cutting. */
const solid = (c: number): boolean => gBlock[c] !== FREE;
/** Zombies walk free cells, keeping to the wide passages, and break through walls (cost = time to break them);
 *  trees, water and cliffs stop them; building interiors are sources only. */
export function flowEnter(c: number): number {
  const b = gBlock[c];
  if (b === FREE) return gWide[c] ? (gDomain[c] ? FLOW_DEF.domain : 1) : FLOW_DEF.narrow;
  if (b !== BUILDING) return Number.POSITIVE_INFINITY;
  const bl = BLD[gBld[c]];
  return bl?.def.wall ? FLOW_DEF.wallBase + bl.hp / FLOW_DEF.wallHpPer : 1;
}
const open = (c: number): boolean =>
  gBlock[c] === FREE || gGate[c] === 2 || (gBlock[c] === BUILDING && BLD[gBld[c]]?.def.wall === true);

// sized for the map: rebuilt by flowInit when its size changes (live bindings)
let grid = { n: 0, solid };
let field = createFlowField({ ...grid, enter: flowEnter, open });
function alliedSolid(c: number): boolean {
  return solid(c) && gGate[c] !== 1;
}
function navigation(n: number, blocked: (c: number) => boolean) {
  const map = { n, solid: blocked };
  return { map, search: createGridAStar(map), regions: createGridRegions(map), ver: -1 };
}
type Nav = ReturnType<typeof navigation>;
let march: MarchGrid | undefined;
let marchFor: Nav | undefined;
let marchVersion = -1;
let outside = navigation(0, solid);
let allied = navigation(0, alliedSolid);
const colonySolid = (c: number) => solid(c) && gGate[c] !== 2;
let colony = navigation(0, colonySolid);
const network = (f: number) => (f === FLOW_F ? colony : isAlly(HUMAN, f) ? allied : outside);

/** Flow field cost to the nearest player building, and the next cell toward it, per cell. */
export let fDist = field.dist;
export let fNext = field.next;
/** Layout version the regions were labelled at; map version the field last read every cell at. */
const seen = { map: -1 };

/** Sizes the flow field, A* and regions for the map on the grid (after genMap). */
export function flowInit(): void {
  if (grid.n !== N) {
    grid = { n: N, solid };
    field.free();
    field = createFlowField({ ...grid, enter: flowEnter, open });
    march?.free();
    march = N ? new MarchGrid(N) : undefined;
    outside = navigation(N, solid);
    allied = navigation(N, alliedSolid);
    colony = navigation(N, colonySolid);
    seen.map = -1;
  }
  // map generation's kernels may have grown the wasm memory, which replaces the field's arrays
  fDist = field.dist;
  fNext = field.next;
}
flowInit();

/** The grid was written outside buildings and map generation (test setups): computeFlow re-reads every cell. */
export function flowGridEdited(): void {
  seen.map = -1;
}

// Per building id: the building whose cells the field last read, and its sig then. During a game only buildings
// change cells (placed, vacated, wall hp); a new game or a load replaces the objects, so their old cells are re-read.
const seenBld: Building[] = [];
const seenSig: number[] = [];
/** Last spread's inputs may predate a placement, death or wall repair. IDs are append-only. */
export const flowSignatures = (): number[] => seenSig.slice(0, BLD.length);
/** What a building's cells cost in the field depends on: gone, standing, or a wall's hp. */
const sig = (b: Building): number => (!b.alive ? -2 : b.def.wall ? b.hp : -1);
function readCells(cells: readonly number[]): void {
  for (let k = 0; k < cells.length; k++) field.readCell(cells[k]);
}
/** Re-reads only the cells of buildings that changed and trees felled since the last computeFlow (all cells on a new
 *  map): a felled tree's cell read as a tree leaves zombies on it with no way to the camp. */
function readChanged(): void {
  if (seen.map !== LAYOUT.mapVer) {
    field.readAll();
    seen.map = LAYOUT.mapVer;
    seenBld.length = 0;
  }
  readCells(TREE_FELLS.cells);
  TREE_FELLS.cells.length = 0;
  for (let id = 0; id < BLD.length; id++) {
    const b = BLD[id];
    const old = seenBld[id];
    if (old === b && seenSig[id] === sig(b)) continue;
    if (old !== undefined && old !== b) readCells(old.cells);
    readCells(b.cells);
    seenBld[id] = b;
    seenSig[id] = sig(b);
  }
  for (let id = BLD.length; id < seenBld.length; id++) readCells(seenBld[id].cells);
  seenBld.length = BLD.length;
  seenSig.length = BLD.length;
}

export function computeFlow(): void {
  readChanged();
  field.revise();
  // the horde walks toward every building of a faction it is at war with (sim/faction.ts)
  for (let i = 0; i < BLD.length; i++) {
    const b = BLD[i];
    if (!b?.alive || b.def.wall || !isEnemy(FLOW_F, b.f)) continue;
    for (let j = 0; j < b.cells.length; j++) field.source(b.cells[j]);
  }
  field.spread();
  // the kernel's memory may have grown during the search, which replaces its arrays
  fDist = field.dist;
  fNext = field.next;
  FLOW.dirty = false;
}

const cells: number[] = [];

// After a layout edit a short successful A* already proves reachability. Relabel the whole map only
// for blocked endpoints, a long detour or a disconnected goal. Keep the same search and tie order.
function findGoal(s: number, goal: number, nav: Nav, limit: number): number {
  const { search, map } = nav;
  if (
    nav.ver !== LAYOUT.ver &&
    !map.solid(s) &&
    !map.solid(goal) &&
    search.search(s, goal, Math.min(limit, FLOW_DEF.localSearch))
  )
    return goal;
  const t = reachableGoal(s, goal, nav);
  return t >= 0 && search.search(s, t, limit) ? t : -1;
}

/** First hop only, reusing the search buffer for rare detours beyond a local guard field. */
export function pathHop(s: number, goal: number): number {
  const { search } = outside;
  const t = findGoal(s, goal, outside, N * N);
  if (t < 0 || t === s) return -1;
  return search.cells(s, t, cells)[0];
}
/**
 * Soldier path from (sx, sz) to (tx, tz), or null. A target that is blocked or cut off from the start moves to the
 * nearest cell the start can reach: no search ever runs to maxIter looking for an unreachable cell.
 */
export function astar(sx: number, sz: number, tx: number, tz: number, maxIter = N * N, f: number = HUMAN): Path | null {
  const s = cellIdx(sx, sz);
  const t0 = cellIdx(tx, tz);
  if (s < 0 || t0 < 0) return null;
  const nav = network(f);
  const { search } = nav;
  const t = findGoal(s, t0, nav, maxIter);
  if (t < 0) return null;
  const path = search.cells(s, t, cells);
  return t === t0 ? stringPull(path, sx, sz, tx, tz, f) : stringPull(path, sx, sz, cellX(t), cellZ(t), f);
}
/** Large formations share straight runs only while both gate policies and layout agree. */
export function marchGrid(f: number): MarchGrid | undefined {
  const nav = network(f);
  if (march && (marchFor !== nav || marchVersion !== LAYOUT.ver)) {
    const mask = march.open;
    const blocked = nav.map.solid;
    for (let c = 0; c < mask.length; c++) mask[c] = +!blocked(c);
    // Bias very large multi-destination searches. Centre-line smoothing pays back the small detours.
    march.commit(SOLDIER.pathClear, 8);
    marchFor = nav;
    marchVersion = LAYOUT.ver;
  }
  return march;
}

export function marchGoal(s: number, t: number, f: number): number {
  return s < 0 || t < 0 ? -1 : reachableGoal(s, t, network(f));
}

/** Ground component of an open cell, shared by pathfinding and objective placement. */
export function groundRegion(c: number, f: number = HUMAN): number {
  return regionOf(c, network(f));
}
function regionOf(c: number, nav: Nav): number {
  if (nav.ver !== LAYOUT.ver) {
    nav.regions.update();
    nav.ver = LAYOUT.ver;
  }
  return nav.regions.id[c];
}

/** t, or the nearest free cell within 11 rings that s can reach, or -1. */
function reachableGoal(s: number, t: number, nav: Nav): number {
  const { regions, map } = nav;
  // a soldier on a blocked cell gets pushed out to the nearest free one: plan from that one's region
  const from = !map.solid(s) ? s : nearestOpen(map, s, SOLDIER.searchRings);
  if (from < 0) return -1;
  const home = regionOf(from, nav);
  if (regions.id[t] === home) return t;
  return nearestOpen(map, t, SOLDIER.searchRings, (c) => regions.id[c] === home);
}
/** Waypoints along the found cells, dropping those visible from the previous kept one; ends at (tx, tz). */
function stringPull(path: readonly number[], sx: number, sz: number, tx: number, tz: number, f: number): Path {
  const out: Path = [];
  let px = sx;
  let pz = sz;
  for (let i = 0; i + 1 < path.length; i++) {
    const c = path[i];
    const nxt = path[i + 1];
    if (losFree(px, pz, cellX(nxt), cellZ(nxt), f)) continue;
    const wx = cellX(c);
    const wz = cellZ(c);
    out.push([wx, wz]);
    px = wx;
    pz = wz;
  }
  if (path.length) out.push([tx, tz]);
  return out;
}
/** Walking needs shoulder room. A melee strike only needs its centre line. */
export function losFree(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  f: number = HUMAN,
  r: number = SOLDIER.pathClear,
): boolean {
  const ally = isAlly(HUMAN, f);
  const gate = f === FLOW_F;
  const d = hypot(x1 - x0, z1 - z0);
  const n = Math.ceil(d / SOLDIER.pathProbe);
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const x = x0 + (x1 - x0) * t;
    const z = z0 + (z1 - z0) * t;
    if (!r) {
      if (bodyBlocked(x, z, ally, gate)) return false;
      continue;
    }
    if (bodyBlocked(x + r, z + r, ally, gate) || bodyBlocked(x - r, z + r, ally, gate)) return false;
    if (bodyBlocked(x + r, z - r, ally, gate) || bodyBlocked(x - r, z - r, ally, gate)) return false;
  }
  return true;
}
/** Nearest free cell to c within `SOLDIER.searchRings` rings, or -1. */
export function nearestFree(c: number, ok?: (cell: number) => boolean): number {
  return nearestOpen(grid, c, SOLDIER.searchRings, ok);
}
