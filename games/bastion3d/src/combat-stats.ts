// WC3 combat stats of soldiers: crits on shots, evasion of zombie blows (armor: units.ts uDamage). Seeded, no DOM.
import type { AtkType } from './data/damage.ts';
import { FATIGUE } from './data/fatigue.ts';
import { MORALE } from './data/morale.ts';
import { NIGHT_AIM } from './data/night-aim.ts';
import { SKILL } from './data/skills.ts';
import { SOLDIER, type UnitDef } from './data/units.ts';
import { E, EV } from './events.ts';
import { G } from './game-state.ts';
import { shaken } from './morale.ts';
import { SR } from './sim-rng.ts';
import { type Soldier, uDamage } from './units.ts';
import { isWarm } from './warmth.ts';

/** Crit odds of a soldier's shots: its own (base, items, talents), plus instinct for the hero. */
export function critChance(d: UnitDef): number {
  const lv = G.hero.skills.instinct;
  const own = d.crit ?? 0;
  return d.hero && lv ? own + SKILL.instinct.chance[lv - 1] : own;
}

/** One rolled shot; reused, read it before the next roll. */
export const shot = { dmg: 0, crit: false };

/** s's fatigue now: the stored value less rest since it was set. */
export function tiredNow(s: Soldier): number {
  return Math.max(0, s.tired - (G.time - s.tiredAt) * FATIGUE.rest);
}

/** One shot fired by s: tires it (hero exempt). */
export function tire(s: Soldier): void {
  if (s.def.hero) return;
  s.tired = Math.min(1, tiredNow(s) + FATIGUE.perShot);
  s.tiredAt = G.time;
}

/** Rolls soldier s's next shot: damage (cut while shaken, tired, and at night outside every light) and crit; draws
 *  (hero: own stream) only if s can crit. */
export function rollShot(s: Soldier): typeof shot {
  const c = critChance(s.def);
  const roll = c > 0 ? (s.def.hero ? SR.hero() : SR.units()) : 1;
  shot.crit = roll < c;
  shot.dmg = shot.crit ? s.def.dmg * (s.def.critMul ?? 1) : s.def.dmg;
  if (shaken(s)) shot.dmg *= MORALE.dmg;
  if (!s.def.hero) shot.dmg *= 1 - FATIGUE.max * tiredNow(s);
  if (G.night && !s.def.hero && !isWarm(s.x, s.z)) shot.dmg *= NIGHT_AIM.dark;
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
