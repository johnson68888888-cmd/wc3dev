// Hero attributes: strength, agility and intelligence by level, the base stats they grow, and the hero's mana
// (data/vitals.ts numbers).

import type { UnitDef } from '../data/units.ts';
import { type Attr, HERO_ATTRS, PER_POINT, SKILL_MANA } from '../data/vitals.ts';
import { G } from '../sim/game-state.ts';

/** The hero's attribute points at its level (kind's level-1 points + gain per level past the first). */
export function heroAttrs(): Record<Attr, number> {
  const a = HERO_ATTRS[G.hero.kind];
  const lv = G.hero.level - 1;
  return { str: a.base.str + a.gain.str * lv, agi: a.base.agi + a.gain.agi * lv, int: a.base.int + a.gain.int * lv };
}

/** The hero kind's primary attribute (its points also add damage). */
export const heroPrimary = (): Attr => HERO_ATTRS[G.hero.kind].primary;

/** `base` (a hero unit's level-1 numbers) grown by the attribute points gained past level 1; tree bonuses multiply
 *  the hp and damage after. */
export function levelled(base: UnitDef, hpMul: number, dmgMul: number): UnitDef {
  const a = HERO_ATTRS[G.hero.kind];
  const lv = G.hero.level - 1;
  const str = a.gain.str * lv;
  const agi = a.gain.agi * lv;
  const int = a.gain.int * lv;
  return {
    ...base,
    hp: (base.hp + str * PER_POINT.hp) * hpMul,
    dmg: (base.dmg + a.gain[a.primary] * lv * PER_POINT.dmg) * dmgMul,
    regen: base.regen + str * PER_POINT.regen,
    armor: (base.armor ?? 0) + agi * PER_POINT.armor,
    rate: base.rate / (1 + agi * PER_POINT.aspd),
    mana: base.mana + int * PER_POINT.mana,
    manaRegen: base.manaRegen + int * PER_POINT.manaRegen,
  };
}

/** Mana a cast of `key` costs (0: passive or free). */
export const manaCost = (key: string): number => (SKILL_MANA as Record<string, number>)[key] ?? 0;
