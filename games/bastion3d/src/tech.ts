// Building legality: placement cells / territory / zombies / cost (placeCheck), and tech requirements (a def may need
// finished buildings of given keys).
import { BLD, canAfford, type Footprint } from './buildings.ts';
import { BLD_RULES } from './data/building-rules.ts';
import { BDEF, type BuildingDef } from './data/buildings.ts';
import type { UnitDef } from './data/units.ts';
import type { LevelDef } from './data/upgrades.ts';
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

/** Anything that can carry `requires`. */
export type Gated = BuildingDef | UnitDef | LevelDef;

const NAME = Object.fromEntries(Object.values(BDEF).map((d) => [d.key, d.name])) as Record<string, string>;

/** Why `def` is locked (needBld for the first missing building), or '' when every requirement stands. */
export function reqMissing(def: Gated): string {
  const need = def.requires;
  if (!need) return '';
  for (const k of need) if (!BLD.some((b) => b.alive && b.done && b.def.key === k)) return why('needBld', NAME[k]);
  return '';
}

/** placeCheck plus the tech requirement. */
export const buildCheck = (def: BuildingDef, fp: Footprint, ignoreCost = false): string =>
  reqMissing(def) || placeCheck(def, fp, ignoreCost);
