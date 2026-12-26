// Bonuses to one human troop kind. Increases are fractions except flat armor points and aura radius in metres.
import type { UnitDef, UnitKey } from './units.ts';

export const BOOST_KINDS = ['guardsman', 'hammer-guard', 'ranger', 'sniper'] as const satisfies readonly UnitKey[];
export type BoostKind = (typeof BOOST_KINDS)[number];
export const BOOST_FIELDS = [
  'hp',
  'armor',
  'dmg',
  'haste',
  'spd',
  'healing',
  'size',
  'auraHaste',
  'auraRadius',
] as const;
export type UnitBoost = Readonly<Partial<Record<(typeof BOOST_FIELDS)[number], number>>>;
export type UnitBoosts = Partial<Record<UnitKey, UnitBoost>>;

/** Only an explicit increase scales a body. The art's authored scale is in different units on every rig. */
export const bodyScale = (d: UnitDef): number => 1 + (d.boost?.size ?? 0);

/** World metres for weapon reach or a contact area. Ranged weapons and spells keep their own distances. */
export const contactReach = (d: UnitDef, metres: number): number => (d.melee ? metres * bodyScale(d) : metres);
