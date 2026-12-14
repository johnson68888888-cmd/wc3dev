// The hero's skill numbers as they stand now (talents, decrees, legends) for the skill bar tooltips.

import { type DmgSkill, SKILL, type SkillKey } from '../data/skills.ts';
import { heroSkillMul } from '../gear/legend.ts';
import { talentAmp } from '../heroes/hero.ts';
import { cdOf } from '../heroes/hero-skills.ts';
import { G } from '../sim/game-state.ts';
import { pctOf } from './format.ts';

/** Which table holds each damage skill's per-level number, and how the tooltip names it. */
const DMG: Record<DmgSkill, { per: readonly number[]; label: string }> = {
  pierce: { per: SKILL.pierce.dmg, label: '每只伤害' },
  flare: { per: SKILL.flare.dps, label: '每秒伤害' },
  dawn: { per: SKILL.dawn.dmg, label: '伤害' },
  stomp: { per: SKILL.stomp.dmg, label: '伤害' },
  cleave: { per: SKILL.cleave.pct, label: '溅射' },
  dash: { per: SKILL.dash.dmg, label: '每只伤害' },
  bladestorm: { per: SKILL.bladestorm.dmg, label: '每跳伤害' },
  frostnova: { per: SKILL.frostnova.dmg, label: '伤害' },
  frostmourne: { per: SKILL.frostmourne.dmg, label: '额外伤害' },
  frostwyrm: { per: SKILL.frostwyrm.dmg, label: '每次吐息' },
};

const isDmg = (k: SkillKey): k is DmgSkill => k in DMG;
const num = (v: number): string => String(Math.round(v * 10) / 10);

/** Skill k's damage now at level lv: cleave is a share of the hit (no decree), the rest go through heroHit. */
export function skillDmgNow(k: DmgSkill, lv: number): number {
  const base = DMG[k].per[lv - 1] * talentAmp(k);
  return k === 'cleave' ? base : base * heroSkillMul();
}

/** '当前：冷却 9.6 秒，伤害 168' for the learned skill k, '' before it is learned. */
export function skillLive(k: SkillKey): string {
  const lv = G.hero.skills[k];
  if (!lv) return '';
  const parts: string[] = [];
  const cd = cdOf(k, lv);
  if (cd > 0) parts.push(`冷却 ${num(cd)} 秒`);
  if (isDmg(k)) {
    const v = skillDmgNow(k, lv);
    parts.push(`${DMG[k].label} ${k === 'cleave' ? pctOf(v) : num(v)}`);
  }
  return parts.length ? `当前：${parts.join('，')}` : '';
}
