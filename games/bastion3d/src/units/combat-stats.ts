// WC3 combat stats of soldiers: crits on shots, evasion of zombie blows (armor: units.ts uDamage). Seeded, no DOM.
import { STAT_CAP } from '../data/affixes.ts';
import { BOON_VAL } from '../data/boons.ts';
import type { AtkType } from '../data/damage.ts';
import { ARMY_BUFF } from '../data/items.ts';
import { PERK_VAL, SKILL } from '../data/skills.ts';
import { SOLDIER, type UnitDef } from '../data/units.ts';
import { hasPerk } from '../heroes/hero-perks.ts';
import { auraRate } from '../heroes/hero-skills.ts';
import { boonCount, streakMul, techDmgMul } from '../meta/tech-bonuses.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { SR } from '../sim/sim-rng.ts';
import { type Soldier, uDamage } from './units.ts';

/** Crit odds of a soldier's shots: own (base, items, talents), hero passives, auraCrit perk and critFeast boon. */
export function critChance(d: UnitDef, s?: Soldier): number {
  let c = (d.crit ?? 0) + BOON_VAL.critFeast.crit * boonCount('critFeast');
  if (d.hero) {
    const iLv = G.hero.skills.instinct;
    if (iLv) c += SKILL.instinct.chance[iLv - 1];
    const cLv = G.hero.skills.critstrike;
    if (cLv) c += SKILL.critstrike.chance[cLv - 1];
  }
  if (s && hasPerk('auraCrit') && auraRate(s) < 1) c += PERK_VAL.auraCrit;
  return Math.min(Math.max(STAT_CAP.crit, d.crit ?? 0), c);
}

/** One rolled shot; reused, read it before the next roll. */
export const shot = { dmg: 0, crit: false };

/** Crit multiplier for soldier s (adds hero critstrike and critFeast boon; defaults to 2 when s has crit odds). */
export function critMulOf(s: Soldier, c: number): number {
  const base = (s.def.critMul ?? (c > 0 ? 2 : 1)) + BOON_VAL.critFeast.critMul * boonCount('critFeast');
  const lv = s.def.hero ? G.hero.skills.critstrike : 0;
  return lv ? base + SKILL.critstrike.mul[lv - 1] : base;
}

/** Rolls soldier s's next shot: damage and crit; draws (hero: own stream) only if s can crit. */
export function rollShot(s: Soldier): typeof shot {
  const h = G.hero;
  if (s.def.hero && h.st.windwalk > 0) {
    shot.crit = true;
    shot.dmg = s.def.dmg * SKILL.windwalk.mul[Math.max(1, h.skills.windwalk) - 1];
  } else {
    const c = critChance(s.def, s);
    shot.crit = c > 0 && (s.def.hero ? SR.hero() : SR.units()) < c;
    shot.dmg = shot.crit ? s.def.dmg * critMulOf(s, c) : s.def.dmg;
  }
  shot.dmg *= techDmgMul() * streakMul();
  if (s.def.hero) {
    if (h.st.unbowed > 0 && hasPerk('avatar')) shot.dmg *= PERK_VAL.avatar.dmgMul;
    const hpBoon = boonCount('heroPower');
    if (hpBoon > 0) shot.dmg *= 1 + BOON_VAL.heroPower.dmgMul * hpBoon;
  }
  if (G.buffs.dmg2x > 0) shot.dmg *= ARMY_BUFF.dmg2xMul;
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
