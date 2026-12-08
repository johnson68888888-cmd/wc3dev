// Tech requirements: a def (building, unit, upgrade level) may need finished buildings of given keys.
import { BLD, type Footprint, placeCheck } from './buildings.ts';
import { BDEF, type BuildingDef, type BuildingKey } from './data/buildings.ts';

/** Anything that can carry `requires` (BuildingDef, UnitDef, LevelDef). */
export interface Gated {
  requires?: readonly BuildingKey[];
}

const NEED = Object.fromEntries(Object.values(BDEF).map((d) => [d.key, `需要${d.name}`])) as Record<
  BuildingKey,
  string
>;

/** Why `def` is locked ('需要<建筑名>' for the first missing building), or '' when every requirement stands. */
export function reqMissing(def: Gated): string {
  const need = def.requires;
  if (!need) return '';
  for (const k of need) if (!BLD.some((b) => b.alive && b.done && b.def.key === k)) return NEED[k];
  return '';
}

/** placeCheck plus the tech requirement. */
export const buildCheck = (def: BuildingDef, fp: Footprint, ignoreCost = false): string =>
  reqMissing(def) || placeCheck(def, fp, ignoreCost);
