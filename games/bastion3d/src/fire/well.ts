// Wells: on each fire tick a finished well cuts the fire of every burning tree / ground cell within WELL.r m (a tree
// put out stays standing, like firefighting) and cools the flammable buildings in range so they don't catch fire and
// puts out the ones already burning.

import { eachDiscCell } from '@wc3dev/rts/sim';
import { BLD, type Building } from '../buildings/buildings.ts';
import { FIRE } from '../data/fire.ts';
import { WELL } from '../data/well.ts';
import { E, EV } from '../sim/events.ts';
import { isAlly } from '../sim/faction.ts';
import { CELL, cellIdx, cellX, cellZ, gBlock, gFire, N } from '../world/grid.ts';
import { bBurning } from './building-fire.ts';
import { crossesFireTick } from './fire-spread.ts';

const { tree: TREE, free: FREE } = CELL;
const RR = WELL.r * WELL.r;

function douseCell(c: number, cut: number): void {
  if (gFire[c] === 0) return;
  const b = gBlock[c];
  if (b !== TREE && b !== FREE) return;
  gFire[c] = Math.max(0, gFire[c] - cut);
  if (gFire[c] === 0 && b === TREE) EV.emit(E.treeDoused, cellX(c), 0, cellZ(c), 0, c);
}

function douse(c: number): void {
  douseCell(c, WELL.cut);
}

function douseAround(w: Building): void {
  const c = cellIdx(w.x, w.z);
  if (c >= 0) eachDiscCell(N, c % N, (c / N) | 0, WELL.r, douse);
}

/** Cuts the fire on the footprint of a burning building (douseCell leaves building cells to soldiers); once all its
 *  cells are out it can't re-ignite from its own heat. */
function quench(b: Building): void {
  let lit = false;
  for (let k = 0; k < b.cells.length; k++) {
    const c = b.cells[k];
    gFire[c] = Math.max(0, gFire[c] - WELL.cut);
    lit ||= gFire[c] > 0;
  }
  if (!lit) b.heat = 0;
}

/** One pass over the buildings in range: quenches a burning one, then cools every heated one. */
function buildingsAround(w: Building, dHeat: number): void {
  for (let i = 0; i < BLD.length; i++) {
    const b = BLD[i];
    if (!b.alive || !isAlly(w.f, b.f)) continue;
    const dx = b.x - w.x;
    const dz = b.z - w.z;
    if (dx * dx + dz * dz > RR) continue;
    if (b.done && (b.def.flammable ?? 0) > 0 && bBurning(b)) quench(b);
    if (b.heat > 0) b.heat = Math.max(0, b.heat - dHeat);
  }
}

/** Per step: on a fire tick, every finished well douses the fire around it. Runs before the building fire tick, so
 *  the cells it puts out don't heat the buildings beside them. */
export function wellStep(dt: number): void {
  if (!crossesFireTick(dt)) return;
  const dHeat = WELL.cool * FIRE.tick;
  for (let i = 0; i < BLD.length; i++) {
    const w = BLD[i];
    if (w.alive && w.done && w.def.key === 'well') {
      douseAround(w);
      buildingsAround(w, dHeat);
    }
  }
}
