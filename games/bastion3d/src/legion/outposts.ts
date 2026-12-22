// Stable factory keys resolve authored combat slots without changing their order.

import type { Building } from '../buildings/buildings.ts';
import { HOST } from '../data/legion.ts';
import { G } from '../sim/game-state.ts';
import { gBld } from '../world/grid.ts';

const slots = new Map(HOST.map((u, i) => [u.site, i + 1]));
export function assignSite(b: Building): void {
  b.host = slots.get(b.def.key);
}
export function clearMouth(b: Building): void {
  for (const cells of G.sideCells)
    for (let i = cells.length - 1; i >= 0; i--) if (gBld[cells[i]] === b.id) cells.splice(i, 1);
}
