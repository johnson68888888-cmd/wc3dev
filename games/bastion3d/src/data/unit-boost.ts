// Bonuses to one human troop kind. Increases are fractions except flat points, counts, seconds and radii in metres.
import { TROOP_LIMIT, type TroopRule } from './army-rules.ts';
import type { UnitDef, UnitKey } from './units.ts';

export const BOOST_KINDS = ['guardsman', 'hammer-guard', 'ranger', 'sniper'] as const satisfies readonly UnitKey[];
export type BoostKind = (typeof BOOST_KINDS)[number];
export const BOOST_FIELDS = [
  'hp',
  'flatHp',
  'armor',
  'dmg',
  'flatDmg',
  'crit',
  'critMul',
  'leech',
  'reflect',
  'block',
  'blockCut',
  'reduction',
  'overheal',
  'shieldCap',
  'shieldTime',
  'weight',
  'tenacity',
  'slowResist',
  'skillHaste',
  'skillRadius',
  'growthDmg',
  'growthSize',
  'growthPeriod',
  'growthLimit',
  'growthHold',
  'haste',
  'spd',
  'healing',
  'size',
  'auraHaste',
  'auraRadius',
] as const;
export type BoostField = (typeof BOOST_FIELDS)[number];
export type UnitBoost = Readonly<Partial<Record<BoostField, number>> & { rules?: readonly TroopRule[] }>;
export type UnitBoosts = Partial<Record<UnitKey, UnitBoost>>;

/** Inputs supplied together, e.g. the active cards and equipment. Last entry for the same source replaces it. */
export const MULTIPLIED = ['hp', 'dmg', 'haste', 'spd', 'size', 'healing', 'skillHaste', 'skillRadius'] as const;
export interface BoostSource {
  readonly id: number;
  readonly add?: UnitBoost;
  readonly multiply?: Readonly<Partial<Record<(typeof MULTIPLIED)[number], number>>>;
}

/** Only an explicit increase scales a body. The art's authored scale is in different units on every rig. */
export const bodyScale = (d: UnitDef): number => 1 + (d.boost?.size ?? 0);

/** World metres for weapon reach or a contact area. Ranged weapons and spells keep their own distances. */
export const contactReach = (d: UnitDef, metres: number): number => (d.melee ? metres * bodyScale(d) : metres);

/** Use once at cast time. The resulting world radius belongs to the warning, search, impact and view alike. */
export const troopRadius = (d: UnitDef, metres: number, contact = false): number =>
  Math.min(TROOP_LIMIT.radius, (contact ? contactReach(d, metres) : metres) * (1 + (d.boost?.skillRadius ?? 0)));

export const troopCooldown = (d: UnitDef, seconds: number): number => seconds / (1 + (d.boost?.skillHaste ?? 0));
