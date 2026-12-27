// Soldier spatial hash: zombie scans for soldiers (guard.ts) and soldier separation query it instead of all of SOL.
// Rebuilt before the soldier step and again before the zombie step (soldiers move in between); hits are candidates,
// callers re-test live positions, so results match a full scan.
import { createGridHash } from '@wc3dev/core';
import { N } from '../world/grid.ts';
import { moveContact } from './army-contacts.ts';
import { SOL, SOL_IDS } from './units.ts';

const CELL = 8;
// up to this many SOL slots a query lists them all: cheaper than building and walking the grid
const SCAN_MAX = 16;
// widens every query a hair: the live re-test, not float rounding at the rim, decides
const PAD = 1e-6;
const hashFor = (n: number, cell = CELL) =>
  createGridHash({ cell, minX: -n / 2, minZ: -n / 2, cols: Math.ceil(n / cell), rows: Math.ceil(n / cell) });
let grid = hashFor(N);
let gridN = N;
// Only separation restores slot order. Other queries retain their original tie order in the 8 m cells.
let fine: typeof grid | undefined;
const FINE_FROM = 1024;
let fineReady = false;
// positions at the last build, by SOL slot
let bx = new Float64Array(64);
let bz = new Float64Array(64);
// farthest any soldier has moved since the last build (solMoved)
export const soldierCells = { grid, revision: 0, next: 0, drift: 0 };

/** Indexes every SOL slot (dead ones too: callers check alive) at its current position. */
export function solIndex(): void {
  if (gridN !== N) {
    grid = hashFor(N);
    fine = undefined;
    gridN = N;
  }
  const n = SOL.length;
  soldierCells.revision++;
  soldierCells.grid = grid;
  soldierCells.next = SOL_IDS.next;
  soldierCells.drift = 0;
  fineReady = false;
  if (n <= SCAN_MAX) return;
  if (bx.length < n) {
    bx = new Float64Array(n * 2);
    bz = new Float64Array(n * 2);
  }
  for (let k = 0; k < n; k++) {
    bx[k] = SOL[k].x;
    bz[k] = SOL[k].z;
  }
  grid.build(n, bx, bz);
}

/** Soldier in slot k has moved since the build: later queries widen by its distance from the indexed spot. */
export function solMoved(k: number): void {
  if (SOL.length <= SCAN_MAX) return;
  moveContact(SOL[k]);
  const dx = SOL[k].x - bx[k];
  const dz = SOL[k].z - bz[k];
  const d = Math.sqrt(dx * dx + dz * dz);
  if (d > soldierCells.drift) soldierCells.drift = d;
}

/** solGather's query, written by the caller: x, z, radius (doubles passed to a call V8 does not inline are boxed,
 *  docs/rules/performance.md). */
export const SQ = new Float64Array(3);
/** Gathers the slots that may be within SQ's radius of (SQ x, z) into solHits(), returns the count; a superset:
 *  callers re-test live positions. */
export function solGather(): number {
  const n = SOL.length;
  if (n > SCAN_MAX) {
    hits = grid.hits;
    return grid.gather(SQ[0], SQ[1], SQ[2] + soldierCells.drift + PAD, n);
  }
  hits = ALL;
  return n;
}
const ALL = Int32Array.from({ length: SCAN_MAX }, (_, k) => k);
let hits = ALL;
export const solHits = (): Int32Array => hits;

function neighbours(): number {
  if (grid.count < FINE_FROM || SOL.length < FINE_FROM) return solGather();
  fine ??= hashFor(N, 2);
  const small = fine;
  if (!fineReady) {
    small.build(grid.count, bx, bz);
    fineReady = true;
  }
  hits = small.hits;
  return small.gather(SQ[0], SQ[1], SQ[2] + soldierCells.drift + PAD, SOL.length);
}

// solNear output (module scratch)
let near = new Int32Array(16);
/** Slots of the living soldiers other than slot k closer than SQ's radius to it (and not on top of it), in slot
 *  order (float sums over them then match a scan of SOL), into solNearSlots(); returns the count. */
export function solNear(k: number): number {
  const s = SOL[k];
  SQ[0] = s.x;
  SQ[1] = s.z;
  const r = SQ[2];
  const n = neighbours();
  if (near.length < n) near = new Int32Array(n * 2);
  let m = 0;
  for (let q = 0; q < n; q++) {
    const o = SOL[hits[q]];
    if (o === s || !o.alive) continue;
    const dx = s.x - o.x;
    const dz = s.z - o.z;
    const d2 = dx * dx + dz * dz;
    if (!(d2 >= r * r || d2 <= 1e-6)) near[m++] = hits[q];
  }
  // insertion sort: a few neighbours at most
  for (let i = 1; i < m; i++) {
    const v = near[i];
    let j = i - 1;
    for (; j >= 0 && near[j] > v; j--) near[j + 1] = near[j];
    near[j + 1] = v;
  }
  return m;
}
export const solNearSlots = (): Int32Array => near;
