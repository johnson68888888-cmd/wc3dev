// Felled pines regrow: stump, then sapling, then a tree again on a seeded delay. The queue is ordered by due time, so
// a step only looks at its head (no map scan).
import type { Hasher } from '@wc3dev/core';
import { REGROW } from '../data/regrow.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { SR } from '../sim/sim-rng.ts';
import { SOL } from '../units/units.ts';
import {
  CELL,
  cellX,
  cellZ,
  FLOW,
  gBlock,
  gClaim,
  gCut,
  gFire,
  LAYOUT,
  type Stump,
  TREE_FELLS,
  trees,
} from '../world/grid.ts';
import { Z, zGather, zHits } from '../zombies/zombies.ts';

const { queue, fresh } = TREE_FELLS;

/** Saplings and stumps as pine records, for the view to give their instances back (hidden or growing). */
export const regrowing = (): readonly Stump[] => queue;

function delay(range: readonly [number, number], burnt: boolean): number {
  const d = range[0] + SR.regrow() * (range[1] - range[0]);
  return d * (G.map.biome === 'snow' ? REGROW.snow : 1) * (burnt ? REGROW.burnt : 1);
}

function enqueue(e: Stump): void {
  let i = queue.length;
  while (i > 0 && queue[i - 1].at > e.at) i--;
  queue.splice(i, 0, e);
}

function zombieNear(x: number, z: number, r: number): boolean {
  if (Z.n <= 64) {
    for (let i = 0; i < Z.n; i++) if (Math.abs(Z.x[i] - x) <= r && Math.abs(Z.z[i] - z) <= r) return true;
    return false;
  }
  const n = zGather(x, z, r * Math.SQRT2 + 0.5);
  const hits = zHits();
  for (let k = 0; k < n; k++) {
    const i = hits[k] as number;
    if (Math.abs(Z.x[i] - x) <= r && Math.abs(Z.z[i] - z) <= r) return true;
  }
  return false;
}

/** A unit stands on or beside cell c (uses spatial hash zGather when the horde is large). */
function unitNear(c: number): boolean {
  const x = cellX(c);
  const z = cellZ(c);
  const r = 0.5 + REGROW.clear;
  if (zombieNear(x, z, r)) return true;
  for (let k = 0; k < SOL.length; k++) {
    const s = SOL[k];
    if (s.alive && Math.abs(s.x - x) <= r && Math.abs(s.z - z) <= r) return true;
  }
  return false;
}

function plant(e: Stump): void {
  const c = e.c;
  gBlock[c] = CELL.tree;
  if (gCut[c]) LAYOUT.cutVer++;
  gCut[c] = 0;
  gClaim[c] = -1;
  gFire[c] = 0;
  trees.push({ x: e.x, z: e.z, c, dead: false, s: e.s, rot: e.rot });
  TREE_FELLS.cells.push(c);
  LAYOUT.ver++;
  FLOW.dirty = true;
  EV.emit(E.treeRegrow, cellX(c), 0, cellZ(c), 0, c);
}

/** Runs the stage of e that came due: waits while the cell is taken, sprouts the sapling, plants the tree. */
function advance(e: Stump): void {
  const c = e.c;
  if (gBlock[c] !== CELL.free || gFire[c] !== 0) {
    if (e.stage === 1) EV.emit(E.treeRegrow, cellX(c), 0, cellZ(c), -1, c);
    e.stage = 0;
    e.at = G.time + REGROW.retry;
  } else if (unitNear(c)) e.at = G.time + REGROW.retry;
  else if (e.stage === 0) {
    const grow = delay(REGROW.grow, false);
    e.stage = 1;
    e.at = G.time + grow;
    EV.emit(E.treeRegrow, cellX(c), 0, cellZ(c), grow, c);
  } else {
    plant(e);
    return;
  }
  enqueue(e);
}

/** Gives the stumps felled since the last call their due time. */
function schedule(): void {
  if (!fresh.length) return;
  for (let k = 0; k < fresh.length; k++) {
    const e = fresh[k];
    e.at = G.time + delay(REGROW.stump, e.burnt);
    enqueue(e);
  }
  fresh.length = 0;
}

/** Per step: schedules the stumps felled since the last step, then advances whatever came due. */
export function regrowStep(): void {
  schedule();
  while (queue.length > 0 && queue[0].at <= G.time) advance(queue.shift() as Stump);
}

/** Scheduled stumps and saplings as plain data (a copy; fresh stumps are scheduled first). */
export function regrowSave(): Stump[] {
  schedule();
  return queue.map((e) => ({ ...e }));
}

/** Replaces the queue with saved entries (already ordered by `at`). */
export function regrowLoad(saved: readonly Stump[]): void {
  fresh.length = 0;
  queue.length = 0;
  for (const e of saved) queue.push({ ...e });
}

export function regrowHash(h: Hasher): void {
  h.num(queue.length);
  for (const e of queue) h.num(e.c).num(e.at).num(e.stage).num(+e.burnt);
}
