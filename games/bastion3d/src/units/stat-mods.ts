// Modifiers on soldiers' and the hero's attacks (decrees, tech, runes, kill streak, skills, sight): the one place the
// sim and the panel's breakdowns (stat-breakdown.ts) read them. Allocation-free.
import { BOON_VAL } from '../data/boons.ts';
import { ARMY_BUFF } from '../data/items.ts';
import { PERK_VAL } from '../data/skills.ts';
import { hasPerk } from '../heroes/hero-perks.ts';
import { auraRate } from '../heroes/hero-skills.ts';
import { deathAuraRate } from '../heroes/lich-skills.ts';
import { boonCount, legionDmg, legionRate, streakMul, techDmgMul, techRateMul } from '../meta/tech-bonuses.ts';
import { G, sight } from '../sim/game-state.ts';
import type { Soldier } from './units.ts';

/** Damage factor of the double-damage rune while it runs. */
export const runeDmgMul = (): number => (G.buffs.dmg2x > 0 ? ARMY_BUFF.dmg2xMul : 1);

/** Attack interval factor of the haste rune or scroll while it runs. */
export const runeRateMul = (): number => (G.buffs.haste > 0 ? ARMY_BUFF.hasteRate : 1);

/** Attack interval factor of the vampArmy decree's stacks. */
export const vampRateMul = (): number => BOON_VAL.vampArmy.rate ** boonCount('vampArmy');

/** The hero's damage factor of the avatar talent while unbowed runs; 1 for anyone else. */
export const avatarMul = (s: Soldier): number =>
  s.def.hero && G.hero.st.unbowed > 0 && hasPerk('avatar') ? PERK_VAL.avatar.dmgMul : 1;

/** The hero's (and its summons') damage factor of the heroPower decree's stacks; 1 for anyone else. */
export function heroPowerMul(s: Soldier): number {
  const n = s.def.hero || s.def.summon ? boonCount('heroPower') : 0;
  return n > 0 ? 1 + BOON_VAL.heroPower.dmgMul * n : 1;
}

export const forgedDmg = (s: Soldier): number => (s.def.hero || s.def.summon ? 1 : legionDmg());
export const forgedRate = (s: Soldier): number => (s.def.hero || s.def.summon ? 1 : legionRate());

/** Damage soldier s deals with a rolled hit of `raw` (its def damage, × crit): weapon tech and the kill streak, the
 *  hero's own factors, then the rune. A factor of 1 leaves the number exactly as it was. */
export function shotDmg(s: Soldier, raw: number): number {
  let d = raw * (techDmgMul() * streakMul());
  d *= avatarMul(s);
  d *= heroPowerMul(s);
  return d * runeDmgMul() * forgedDmg(s);
}

/** Seconds between soldier s's attacks now: its own interval × the hero's aura (a Ghoul: also the Death Aura) × the
 *  rune and the vampArmy decree. */
export const soldierRate = (s: Soldier): number =>
  s.def.rate * auraRate(s) * deathAuraRate(s) * (runeRateMul() * vampRateMul()) * techRateMul() * forgedRate(s);

/** Soldier s's reach now: its own range × the sight factor (night, weather, the dark trial). */
export const soldierRange = (s: Soldier): number => s.def.range * sight();
