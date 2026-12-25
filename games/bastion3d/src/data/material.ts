// Building material: wood takes more normal and less siege damage than stone; flesh (the horde's) takes both evenly.
// Derived from the key, not saved.

import { SPIRE_KEYS, type SpireKey } from './arcane-spires.ts';
import type { BuildingKey } from './buildings.ts';
import { NEST_KEYS, type NestKey } from './calamity-nests.ts';
import type { AtkType } from './damage.ts';
import { COLONY_KEYS, type ColonyKey } from './horde-sites.ts';
import { MECH_KEYS, type MechKey } from './sky-grid.ts';

export type Material = 'wood' | 'stone' | 'flesh' | 'metal';

export const BLD_MATERIAL = {
  ...(Object.fromEntries(COLONY_KEYS.map((k) => [k, 'flesh'])) as Record<ColonyKey, 'flesh'>),
  ...(Object.fromEntries(MECH_KEYS.map((k) => [k, 'metal'])) as Record<MechKey, 'metal'>),
  ...(Object.fromEntries(SPIRE_KEYS.map((k) => [k, 'stone'])) as Record<SpireKey, 'stone'>),
  ...(Object.fromEntries(NEST_KEYS.map((k) => [k, 'flesh'])) as Record<NestKey, 'flesh'>),
  house: 'wood',
  saw: 'wood',
  mercenaryCamp: 'wood',
  lordAltar: 'stone',
  barracks: 'wood',
  shop: 'wood',
  wall: 'wood',
  ballista: 'wood',
  catapult: 'wood',
  lookout: 'wood',
  warehouse: 'wood',
  oil: 'wood',
  dock: 'wood',
  cc: 'stone',
  swall: 'stone',
  gate: 'stone',
  frost: 'stone',
  tower: 'stone',
  altar: 'stone',
  brazier: 'stone',
  well: 'stone',
  hive: 'flesh',
  nest: 'flesh',
  totem: 'flesh',
  pit: 'flesh',
  spike: 'flesh',
  pool: 'flesh',
} as const satisfies Record<BuildingKey, Material>;

/** Damage multiplier per material per attack type, on top of the armor-type multiplier; a type left out is 1. */
export const MATERIAL_TAKE = {
  wood: { normal: 1.25, siege: 0.85 },
  stone: { normal: 0.85, siege: 1.1 },
  flesh: {},
  metal: { normal: 0.85, siege: 1.1 },
} as const satisfies Record<Material, Partial<Record<AtkType, number>>>;

const TAKE: Record<Material, Partial<Record<AtkType, number>>> = MATERIAL_TAKE;

export const materialAt = (key: BuildingKey, lv: number): Material =>
  key === 'house' && lv > 1 ? 'stone' : BLD_MATERIAL[key];
export const materialMul = (key: BuildingKey, atk: AtkType, lv = 1): number => TAKE[materialAt(key, lv)][atk] ?? 1;
