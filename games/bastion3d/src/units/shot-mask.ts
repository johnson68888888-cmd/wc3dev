// Mask only cells opaque to every shot in this batch. Towers can shoot through their own footprint,
// so they keep the single-shot path. The exact ray still checks cliffs, wall exceptions and tree heights.
import { BLD } from '../buildings/buildings.ts';
import { SOLDIER } from '../data/units.ts';
import { FLOW_F, HUMAN, isAlly } from '../sim/faction.ts';
import { CELL, gBld, gBlock, gGate, LAYOUT } from '../world/grid.ts';
import { NEAR, RAY_STEP, treesOpaque } from '../world/ray-cover.ts';
import { approachBatch, prepareSight, volleyId } from '../zombies/volley.ts';
import { crowd, MAX_RAD, Z, ZSTATE } from '../zombies/zombies.ts';

let landVersion = -1;
let landBatch = -1;
let layout = -1;
let batch = -1;
// A formation firing through a breach can see dozens of targets. Beyond this, let the
// priority scan discard expensive rays on its own rather than tracing an entire open field.
const MAX_VISIBLE = 64;

function update(mask: Uint8Array): void {
  layout = LAYOUT.ver;
  batch = volleyId;
  mask.set(gBlock);
  for (const b of BLD) {
    if (!b?.def.wall) continue;
    for (const c of b.cells) if (gBld[c] === b.id && mask[c] === CELL.building) mask[c] = CELL.free;
  }
}

function prepared(): typeof crowd.sight {
  const { sight } = crowd;
  if (!sight) return;
  if (batch !== volleyId || layout !== LAYOUT.ver) {
    update(sight.mask);
    sight.commit();
  }
  prepareSight(crowd, Z, ZSTATE.dying);
  return sight;
}

/** Walkers can strike within reach, or approach along an unobstructed path. Preserve faction gates. */
export function firstApproach(x: number, z: number, range: number, reach: number, f: number): number {
  const { sight } = crowd;
  if (!sight || !approachBatch(crowd, Z)) return -2;
  if (landBatch !== volleyId || landVersion !== LAYOUT.ver) {
    landBatch = volleyId;
    landVersion = LAYOUT.ver;
    sight.land.set(gBlock);
    sight.gates.set(gGate);
  }
  prepareSight(crowd, Z, ZSTATE.dying);
  const pass = f === FLOW_F ? 2 : isAlly(HUMAN, f) ? 1 : 0;
  return sight.approach(x, z, range, MAX_RAD, reach, SOLDIER.pathProbe, SOLDIER.pathClear, pass, true);
}

/** -1 proves there is no shot, -2 asks for an ordinary search. A non-negative result needs its exact checks. */
export function firstVisible(x: number, z: number, r: number, live: number, shift: number, slot: number): number {
  const sight = prepared();
  if (!sight) return -2;
  const other = treesOpaque ? CELL.tree : CELL.building;
  return sight.nearest(x, z, r, live, MAX_RAD, shift, NEAR, RAY_STEP, CELL.building, other, slot, true);
}

/** Returns -1 on a small crowd or an open field, where nearest-first selection usually wins immediately. */
export function visibleGather(x: number, z: number, r: number, shift: number, slot: number): number {
  const { sx, sz, hits, hitD2, list } = crowd;
  const sight = prepared();
  if (!sight) return -1;
  const other = treesOpaque ? CELL.tree : CELL.building;
  const n = sight.scan(x, z, r + MAX_RAD, shift, NEAR, RAY_STEP, CELL.building, other, MAX_VISIBLE, slot, true, r);
  for (let j = 0; j < n; j++) {
    const q = sight.hits[j];
    const dx = sx[q] - x;
    const dz = sz[q] - z;
    hits[j] = list[q];
    hitD2[j] = dx * dx + dz * dz;
  }
  return n;
}
