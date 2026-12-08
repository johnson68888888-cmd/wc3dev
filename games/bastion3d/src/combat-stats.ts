// WC3 combat stats of soldiers: crits on shots, evasion of zombie blows (armor: units.ts uDamage). Seeded, no DOM.
import type { AtkType } from './data/damage.ts';
import { SKILL } from './data/skills.ts';
import { SOLDIER, type UnitDef } from './data/units.ts';
import { MORALE } from './data/morale.ts';
import { E, EV } from './events.ts';
import { G } from './game-state.ts';
import { shaken } from './morale.ts';
import { SR } from './sim-rng.ts';
import { type Soldier, uDamage } from './units.ts';

/** Crit odds of a soldier's shots: its own (base, items, talents), plus instinct for the hero. */
export function critChance(d: UnitDef): number {
  const lv = G.hero.skills.instinct;
  const own = d.crit ?? 0;
  return d.hero && lv ? own + SKILL.instinct.chance[lv - 1] : own;
}

/** One rolled shot; reused, read it before the next roll. */
export const shot = { dmg: 0, crit: false };

/** Rolls soldier s's next shot: damage (cut while shaken, morale.ts) and whether it crits. Draws (hero: its own stream) only when s can crit. */
export function rollShot(s: Soldier): typeof shot {
  const c = critChance(s.def);
  const roll = c > 0 ? (s.def.hero ? SR.hero() : SR.units()) : 1;
  shot.crit = roll < c;
  shot.dmg = shot.crit ? s.def.dmg * (s.def.critMul ?? 1) : s.def.dmg;
  if (shaken(s)) shot.dmg *= MORALE.dmg;
  return shot;
}

/** A zombie's atk blow on soldier s: it may evade (its own odds); uDamage applies armor. */
export function blowOn(s: Soldier, dmg: number, atk: AtkType): void {
  const ev = s.def.evade ?? 0;
  if (ev > 0 && (s.def.hero ? SR.hero() : SR.units()) < ev) {
    EV.emit(E.evaded, s.x, SOLDIER.shotY, s.z);
    return;
  }
  uDamage(s, dmg, atk);
}
