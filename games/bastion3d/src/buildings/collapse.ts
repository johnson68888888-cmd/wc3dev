// Building collapse: a destroyed building (not walls, not the command centre) crushes zombies beside its heap.

import { COLLAPSE } from '../data/collapse.ts';
import { ZTYPE } from '../data/zombies.ts';
import { SR } from '../sim/sim-rng.ts';
import { SOL } from '../units/units.ts';
import { nearestFree } from '../world/flow.ts';
import { CELL, cellIdx, cellX, cellZ, gBld, gBlock } from '../world/grid.ts';
import { zDamageArea } from '../zombies/zombie-damage.ts';
import { Z, zSpawn } from '../zombies/zombies.ts';
import type { Building } from './buildings.ts';

/** Crush damage and radius of b's collapse; 0 for walls and the command centre. */
export function collapseDamage(b: Building): number {
  if (b.def.wall || b.def.key === 'cc') return 0;
  return Math.max(COLLAPSE.min, Math.min(COLLAPSE.max, b.mhp * COLLAPSE.dmgPerHp));
}

export function collapseRadius(b: Building): number {
  return b.def.w / 2 + COLLAPSE.perCell;
}

/** Hits every zombie within the collapse radius of b by its crush damage (soldiers are spared). */
export function collapseAt(b: Building): void {
  const dmg = collapseDamage(b);
  if (dmg > 0) zDamageArea(b.x, b.z, collapseRadius(b), dmg, COLLAPSE.atk);
  evictRubble(b);
}

/** True when (x, z) lies on b's fresh heap. */
const onHeap = (b: Building, x: number, z: number): boolean => {
  const c = cellIdx(x, z);
  return c >= 0 && gBlock[c] === CELL.rubble && gBld[c] === b.id;
};

/**
 * Moves every living zombie and soldier standing on b's fresh heap to the nearest free cell (flow has no way out of
 * rubble).
 */
function evictRubble(b: Building): void {
  if (b.rubble <= 0) return;
  for (let i = 0; i < Z.n; i++) {
    if (!onHeap(b, Z.x[i], Z.z[i])) continue;
    const f = nearestFree(cellIdx(Z.x[i], Z.z[i]));
    if (f < 0) continue;
    Z.x[i] = Z.px[i] = cellX(f);
    Z.z[i] = Z.pz[i] = cellZ(f);
  }
  for (let k = 0; k < SOL.length; k++) {
    const s = SOL[k];
    if (!s.alive || !onHeap(b, s.x, s.z)) continue;
    const f = nearestFree(cellIdx(s.x, s.z));
    if (f < 0) continue;
    s.x = s.px = cellX(f);
    s.z = s.pz = cellZ(f);
  }
}

/** Spawns n walkers around house b; those that land on its heap start on the nearest free cell instead. */
export function releaseHouse(b: Building, n: number, spread: number): void {
  for (let k = 0; k < n; k++) {
    let x = b.x + (SR.buildings() - 0.5) * spread;
    let z = b.z + (SR.buildings() - 0.5) * spread;
    const c = cellIdx(x, z);
    const f = c >= 0 && gBlock[c] !== CELL.free ? nearestFree(c) : -1;
    if (f >= 0) {
      x = cellX(f) + (x - Math.floor(x) - 0.5) * 0.6;
      z = cellZ(f) + (z - Math.floor(z) - 0.5) * 0.6;
    }
    zSpawn(ZTYPE.walker, x, z, true);
  }
}
