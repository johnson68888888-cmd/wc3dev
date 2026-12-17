// Hero attributes: strength, agility and intelligence by level, the base stats they grow, and the hero's mana
// (data/vitals.ts numbers), with the points worn gear adds.

import { HERO } from '../data/hero.ts';
import type { UnitDef } from '../data/units.ts';
import { type Attr, HERO_ATTRS, PER_POINT, SKILL_MANA } from '../data/vitals.ts';
import { gearStats } from '../gear/gear.ts';
import { G } from '../sim/game-state.ts';

/** Attribute points the worn gear adds (data/affixes.ts str / agi / int; main-attribute points go to the primary). */
export function gearAttrs(): Record<Attr, number> {
  const pts = { str: 0, agi: 0, int: 0 };
  for (let s = 0; s < HERO.slots; s++) {
    const it = G.hero.items[s];
    if (!it || typeof it === 'string') continue;
    const b = gearStats(it);
    pts.str += b.str;
    pts.agi += b.agi;
    pts.int += b.int;
    pts[heroPrimary()] += b.main;
  }
  return pts;
}

/** The hero's attribute points: the kind's level-1 points, the gain per level past the first, and its gear's. */
export function heroAttrs(): Record<Attr, number> {
  const a = HERO_ATTRS[G.hero.kind];
  const lv = G.hero.level - 1;
  const g = gearAttrs();
  return {
    str: a.base.str + a.gain.str * lv + g.str,
    agi: a.base.agi + a.gain.agi * lv + g.agi,
    int: a.base.int + a.gain.int * lv + g.int,
  };
}

/** The hero kind's primary attribute (its points also add damage). */
export const heroPrimary = (): Attr => HERO_ATTRS[G.hero.kind].primary;

/** `d` grown by attribute points `p` on top of the ones it was made with (PER_POINT each; the primary adds damage). */
export function attrGrowth(d: UnitDef, p: Record<Attr, number>): UnitDef {
  return {
    ...d,
    hp: d.hp + p.str * PER_POINT.hp,
    dmg: d.dmg + p[heroPrimary()] * PER_POINT.dmg,
    regen: d.regen + p.str * PER_POINT.regen,
    armor: (d.armor ?? 0) + p.agi * PER_POINT.armor,
    rate: d.rate / (1 + p.agi * PER_POINT.aspd),
    mana: d.mana + p.int * PER_POINT.mana,
    manaRegen: d.manaRegen + p.int * PER_POINT.manaRegen,
  };
}

/** `base` (a hero unit's level-1 numbers) grown by the attribute points gained past level 1; tree bonuses multiply
 *  the hp and damage after. */
export function levelled(base: UnitDef, hpMul: number, dmgMul: number): UnitDef {
  const a = HERO_ATTRS[G.hero.kind];
  const lv = G.hero.level - 1;
  const d = attrGrowth(base, { str: a.gain.str * lv, agi: a.gain.agi * lv, int: a.gain.int * lv });
  return { ...d, hp: d.hp * hpMul, dmg: d.dmg * dmgMul };
}

/** Mana a cast of `key` costs (0: passive or free). */
export const manaCost = (key: string): number => (SKILL_MANA as Record<string, number>)[key] ?? 0;
