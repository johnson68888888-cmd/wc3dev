// What a blow of a calamity weighs on a map: men and walls bear it by the table, and a hero, whatever his armour, loses
// a share of his own life by it, so that nobody stands in front of one of them for long.
import { WOUNDS } from '../data/calamity-war.ts';
import { dmgMul } from '../data/damage.ts';
import { armorCut, type Soldier, soldierArmor } from '../units/units.ts';
import { HAND } from './hand.ts';

/** Damage before armour that a blow of `dmg` does to a soldier, and to a building. */
export function onMan(s: Soldier, dmg: number, giant: boolean): number {
  const { war, might } = HAND;
  const full = dmg * might;
  if (!war) return full;
  if (!s.def.hero) return full * (giant ? war.giant : war.man);
  const share = s.def.hp * Math.min(WOUNDS.most, war.hero * (full / WOUNDS.of));
  return Math.max(full, share / (armorCut(soldierArmor(s)) * dmgMul('siege', s.def.armorType)));
}
export const onHouse = (dmg: number): number => dmg * HAND.might * (HAND.war?.house ?? 1);
