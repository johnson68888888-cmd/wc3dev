// Placement legality: why a building can't stand at a footprint (cells, territory, flatness, zombies, cost).

import { canAfford, type Footprint } from './buildings.ts';
import { BLD_RULES } from './data/building-rules.ts';
import type { BuildingDef } from './data/buildings.ts';
import { CELL, gBlock, terrData } from './grid.ts';
import { flatCells } from './heights.ts';
import { why } from './reason.ts';
import { Z, ZSTATE, zEach } from './zombies.ts';

const onSpot = { blocked: false, x: 0, z: 0, half: 0 };
function zombieOnSpot(i: number): void {
  if (
    Z.state[i] !== ZSTATE.dying &&
    Math.abs(Z.x[i] - onSpot.x) < onSpot.half &&
    Math.abs(Z.z[i] - onSpot.z) < onSpot.half
  )
    onSpot.blocked = true;
}

/** Why a footprint cell of this kind blocks a building. */
const BLOCKED_BY: Record<number, string> = {
  [CELL.tree]: why('tree'),
  [CELL.building]: why('occupied'),
  [CELL.water]: why('water'),
  [CELL.cliff]: why('cliff'),
  [CELL.rubble]: why('rubble'),
};
/** Why `def` can't be placed at fp, or ''. */
export function placeCheck(def: BuildingDef, fp: Footprint, ignoreCost = false): string {
  for (const c of fp.cells) {
    if (c < 0) return why('offMap');
    if (gBlock[c] !== CELL.free) return BLOCKED_BY[gBlock[c]] ?? why('occupied');
    if (def.key !== 'cc' && !terrData[c]) return why('outTerr');
  }
  if (!flatCells(fp.cells)) return why('notFlat');
  onSpot.blocked = false;
  onSpot.x = fp.cx;
  onSpot.z = fp.cz;
  onSpot.half = def.w / 2 + BLD_RULES.zombieClear;
  // the circle around the square's corners
  zEach(fp.cx, fp.cz, onSpot.half * Math.SQRT2, zombieOnSpot);
  if (onSpot.blocked) return why('zombieNear');
  if (!ignoreCost && !canAfford(def)) return why('noRes');
  return '';
}
