// 战力 (data/power.ts): a soldier's, the hero's, a zombie's (zombie-breakdown.ts) and a piece of gear's power from their
// stats. The hero's counts its worn gear's effects and its learnt skills; a piece of gear's is what it adds to the hero
// in its own slot. No DOM.
import { WAVE } from '../data/awakening.ts';
import { HERO } from '../data/hero.ts';
import { IDEF } from '../data/items.ts';
import { POWER as P } from '../data/power.ts';
import { SKILL_KEYS } from '../data/skills.ts';
import type { UnitDef } from '../data/units.ts';
import { type Gear, gearSlot } from '../gear/gear.ts';
import { hasPowerSplash } from '../gear/upgrade.ts';
import { type Carried, heroDef } from '../heroes/hero.ts';
import { G } from '../sim/game-state.ts';
import { armorCut, type Soldier } from './units.ts';

/** The stats power reads: a unit's, or a zombie's live ones. */
export type PowerStats = Pick<UnitDef, 'dmg' | 'rate' | 'range' | 'hp' | 'spd'> &
  Partial<Pick<UnitDef, 'crit' | 'critMul' | 'armor' | 'evade' | 'splash' | 'recovery'>>;

/** Power of stats d: sustained damage (crit averaged, range-weighted), effective health and speed. */
export function defPower(d: PowerStats): number {
  const crit = Math.min(d.crit ?? 0, 1);
  const critMul = d.critMul ?? (crit > 0 ? 2 : 1);
  const dps = (d.dmg / d.rate) * (1 + crit * (critMul - 1)) * (1 + d.range * P.rangeAmp);
  const ehp = d.hp / armorCut(d.armor ?? 0) / (1 - Math.min(d.evade ?? 0, 0.9));
  const splash = d.splash ?? 0;
  const recovery = d.recovery ?? 0;
  return (
    P.dps * (dps + (splash * P.splashTargets) / d.rate) + P.ehp * (ehp + recovery * P.recoveryHits) + P.spd * d.spd
  );
}

/** What gear g's effects (not its stats) are worth. */
function effectPower(g: Gear): number {
  if (g.leg || g.art) return P.legend;
  const shop = g.shop && IDEF[g.shop];
  return g.set || (shop && (shop.frostR || shop.lifesteal)) ? P.effect : 0;
}

/** The hero's power, unrounded: its stats, its worn gear's effects and its learnt skill levels. */
function heroRaw(def = heroDef()): number {
  let p = defPower(def);
  if (def.melee && hasPowerSplash()) p += (P.dps * def.dmg * WAVE.splash * P.splashTargets) / def.rate;
  for (let s = 0; s < HERO.slots; s++) {
    const it = G.hero.items[s];
    if (typeof it === 'object' && it) p += effectPower(it);
  }
  for (let i = 0; i < SKILL_KEYS.length; i++) p += P.skill * G.hero.skills[SKILL_KEYS[i]];
  return p;
}

/** The hero's power. */
export const heroPower = (def?: UnitDef): number => Math.round(heroRaw(def));

/** A soldier's power (the hero's counts its gear and skills). */
export const soldierPower = (s: Soldier): number => (s.def.hero ? heroPower() : Math.round(defPower(s.def)));

/** f's result with slot `slot` holding `it` for the call; the slot is put back before returning. */
function withSlot(slot: number, it: Carried | null, f: () => number): number {
  const items = G.hero.items;
  const was = items[slot];
  items[slot] = it;
  try {
    return f();
  } finally {
    items[slot] = was;
  }
}

/** What g adds to the hero worn in its own slot (against that slot empty). */
export function gearPower(g: Gear): number {
  const s = gearSlot(g);
  return Math.round(withSlot(s, g, heroRaw) - withSlot(s, null, heroRaw));
}

/** How the hero's power changes if g replaces what its slot holds now (0 when g is that item). */
export function gearGain(g: Gear): number {
  const s = gearSlot(g);
  return G.hero.items[s] === g ? 0 : Math.round(withSlot(s, g, heroRaw) - heroRaw());
}
