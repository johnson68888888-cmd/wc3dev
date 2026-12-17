// Skill affixes on worn gear (data/skill-affixes.ts): rolling one onto a purple or orange weapon or trinket, and what
// the worn ones add to a learnt skill (each skill's code adds skillGear(k) where its number is read). No DOM.
import type { Rng } from '@wc3dev/core';
import { AFFIX_TIERS, GEAR } from '../data/affixes.ts';
import { UPGRADE } from '../data/forge.ts';
import { HERO } from '../data/hero.ts';
import { Q } from '../data/quality.ts';
import { SKILL_AFFIX, SKILL_AFFIX_ROLL } from '../data/skill-affixes.ts';
import type { SkillKey } from '../data/skills.ts';
import { G, heroKindDef } from '../sim/game-state.ts';
import { rollTier } from './affix-roll.ts';
import type { Gear } from './gear.ts';
import { effective } from './upgrade.ts';

/** A rolled skill affix: its skill, value (data/skill-affixes.ts units) and tier (1 best). */
export interface SkillAffix {
  k: SkillKey;
  v: number;
  t: number;
}

/** Skill k's affix value at tier t; `roll` in [0, 1) picks within the tier (the table's value is T3's middle). */
export function skillAffixValue(k: SkillKey, t: number, roll: number): number {
  const a = SKILL_AFFIX[k];
  const T = AFFIX_TIERS[t - 1] ?? AFFIX_TIERS[AFFIX_TIERS.length - 1];
  const v = (a.v * (T.lo + (T.hi - T.lo) * roll)) / SKILL_AFFIX_ROLL.t3Mid;
  return Math.sign(a.v) * Math.max(a.step, Math.round(Math.abs(v) / a.step) * a.step);
}

/** Gives g a skill affix of the hero's kind: always on an orange weapon or trinket, with odds on a purple one (which
 *  then loses one random affix for it). */
export function skillRoll(g: Gear, r: Rng): void {
  const slot = GEAR[g.base].slot;
  if ((slot !== 'weapon' && slot !== 'trinket') || g.q < Q.purple) return;
  if (g.q === Q.purple && r() >= SKILL_AFFIX_ROLL.purple) return;
  const skills = heroKindDef().skills;
  const k = skills[Math.floor(r() * skills.length)] as SkillKey;
  const t = rollTier(g.q, g.lv, r);
  g.sk = { k, v: skillAffixValue(k, t, r()), t };
  if (g.q === Q.purple && g.aff.length > 1) g.aff.splice(1 + Math.floor(r() * (g.aff.length - 1)), 1);
}

/** What the worn gear's skill affixes add to skill k (0 until the hero has learnt it). A plain loop: per-hit callers
 *  allocate nothing. */
export function skillGear(k: SkillKey): number {
  if (!G.hero.skills[k]) return 0;
  let n = 0;
  for (let s = 0; s < HERO.slots; s++) {
    const it = G.hero.items[s];
    if (it && typeof it !== 'string' && it.sk?.k === k) n += wornSkill(it, it.sk);
  }
  return n;
}

export function wornSkill(g: Gear, a: SkillAffix): number {
  const lv = effective(g);
  if (!lv) return a.v;
  const tier = AFFIX_TIERS[a.t - 1];
  const spec = SKILL_AFFIX[a.k];
  const roll = ((a.v * SKILL_AFFIX_ROLL.t3Mid) / spec.v - tier.lo) / (tier.hi - tier.lo);
  const v = lv === UPGRADE.max && a.t > 1 ? skillAffixValue(a.k, a.t - 1, Math.min(1, Math.max(0, roll))) : a.v;
  return Math.round((v * (1 + UPGRADE.step * lv)) / spec.step) * spec.step;
}
