// Building collapse: a destroyed building (not walls, not the command centre) crushes zombies beside it; its cells are
// free at once.

import { COLLAPSE } from '../data/collapse.ts';
import { ZTYPE } from '../data/zombies.ts';
import { SR } from '../sim/sim-rng.ts';
import { nearestFree } from '../world/flow.ts';
import { CELL, cellIdx, cellX, cellZ, gBlock } from '../world/grid.ts';
import { zDamageArea } from '../zombies/zombie-damage.ts';
import { zSpawn } from '../zombies/zombies.ts';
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
}

/** Spawns n walkers around house b; those that land on a blocked cell start on the nearest free cell instead. */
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
