// The hero's skill numbers as they stand now (talents, legends) for the skill bar tooltips.

import { type DmgSkill, SKILL, type SkillKey } from '../data/skills.ts';
import { ghoulDef, summonPow } from '../heroes/ghouls.ts';
import { talentAmp } from '../heroes/hero.ts';
import { manaCost } from '../heroes/hero-attrs.ts';
import { cdOf } from '../heroes/hero-skills.ts';
import { wyrmBreathBase } from '../heroes/lich-skills.ts';
import { t } from '../i18n/t.ts';
import { G } from '../sim/game-state.ts';
import type { CardCmd } from './card-cmd.ts';
import { pctOf } from './format.ts';
import { skillBody } from './skill-text.ts';

/** Which table holds each damage skill's per-level number, and how the tooltip names it. */
const DMG: Record<DmgSkill, { per: readonly number[]; label: string }> = {
  pierce: { per: SKILL.pierce.dmg, label: t`每只伤害` },
  flare: { per: SKILL.flare.dps, label: t`每秒伤害` },
  dawn: { per: SKILL.dawn.dmg, label: t`伤害` },
  stomp: { per: SKILL.stomp.dmg, label: t`伤害` },
  cleave: { per: SKILL.cleave.pct, label: t`溅射` },
  dash: { per: SKILL.dash.dmg, label: t`每只伤害` },
  bladestorm: { per: SKILL.bladestorm.dmg, label: t`每跳伤害` },
  frostnova: { per: SKILL.frostnova.dmg, label: t`伤害` },
  frostmourne: { per: SKILL.frostmourne.dmg, label: t`额外伤害` },
  frostwyrm: { per: SKILL.frostwyrm.dmg, label: t`每次吐息` },
};

const isDmg = (k: SkillKey): k is DmgSkill => k in DMG;
const num = (v: number): string => String(Math.round(v * 10) / 10);

/** Skill k's damage now at level lv: cleave is a share of the hit, the rest go through heroHit. */
export function skillDmgNow(k: DmgSkill, lv: number): number {
  if (k === 'frostwyrm') return wyrmBreathBase(lv);
  const base = DMG[k].per[lv - 1] * talentAmp(k);
  return base;
}

function atRank(value: number | readonly number[], lv: number): number {
  return typeof value === 'number' ? value : value[lv - 1];
}

/** Rank-specific bonuses for passives and defensive spells. */
function bonuses(k: SkillKey, lv: number): { k: string; v: string }[] {
  const d = SKILL[k];
  const rows: { k: string; v: string }[] = [];
  if ('chance' in d) rows.push({ k: k === 'frostmourne' ? t`触发几率` : t`暴击几率`, v: pctOf(d.chance[lv - 1]) });
  if ('hps' in d) rows.push({ k: t`每秒恢复`, v: String(d.hps[lv - 1]) });
  if ('take' in d) rows.push({ k: t`减伤`, v: pctOf(1 - d.take[lv - 1]) });
  if ('rate' in d && typeof d.rate !== 'number') rows.push({ k: t`攻击间隔缩短`, v: pctOf(1 - d.rate[lv - 1]) });
  if ('steal' in d) rows.push({ k: t`近战吸血`, v: pctOf(d.steal[lv - 1]) });
  if ('mul' in d) rows.push({ k: k === 'windwalk' ? t`重击倍率` : t`暴击倍率加成`, v: t`${d.mul[lv - 1]} 倍` });
  return rows;
}

/** Actual numbers for this rank, or the first rank when previewing a locked skill. */
export function skillLive(k: SkillKey, level = G.hero.skills[k]): NonNullable<CardCmd['detail']> {
  const d = SKILL[k];
  const lv = level || 1;
  const passive = d.use === 'passive';
  const facts = [passive ? t`被动` : t`主动`, t`${level}/${d.learnAt.length} 级`];
  if (!passive) facts.push(t`冷却 ${num(cdOf(k, lv))} 秒`, t`魔法 ${manaCost(k)}`);
  const rows: { k: string; v: string }[] = [];
  if (isDmg(k)) {
    const v = skillDmgNow(k, lv);
    rows.push({ k: DMG[k].label, v: k === 'cleave' ? pctOf(v) : num(v) });
  }
  if ('len' in d) rows.push({ k: t`距离`, v: t`${d.len} 米` });
  if ('range' in d) rows.push({ k: t`施法距离`, v: t`${d.range} 米` });
  if ('r' in d) rows.push({ k: t`范围`, v: t`${atRank(d.r, lv)} 米` });
  if ('dur' in d) rows.push({ k: t`持续`, v: t`${atRank(d.dur, lv)} 秒` });
  if (k === 'raiseghoul') {
    rows.push({ k: t`召唤数量`, v: String(SKILL.raiseghoul.count[lv - 1]) });
    const ghoul = ghoulDef(lv);
    const burst = SKILL.raiseghoul.burst[lv - 1] * summonPow();
    rows.push(
      { k: t`食尸鬼生命`, v: String(ghoul.hp) },
      { k: t`攻击`, v: String(ghoul.dmg) },
      { k: t`霜爆`, v: num(burst) },
    );
  }
  rows.push(...bonuses(k, lv));
  const text = skillBody(k);
  return { sub: { text: facts.join(' · ') }, rows: rows.length ? rows : undefined, lines: [text] };
}

/** Compare actual ranks only when hovering the plus. The main icon still describes the current cast. */
export function upgradeDetail(k: SkillKey): NonNullable<CardCmd['detail']> {
  const level = G.hero.skills[k];
  const next = skillLive(k, level + 1);
  if (!level) return next;
  const rows = [...(next.rows ?? [])];
  const before = skillLive(k).rows;
  for (const [i, row] of rows.entries()) {
    const old = before?.[i];
    if (old && old.v !== row.v) rows[i] = { ...row, v: `${old.v} → ${row.v}`, good: true };
  }
  if (SKILL[k].use !== 'passive') {
    rows.push({ k: t`冷却`, v: t`${num(cdOf(k, level))} → ${num(cdOf(k, level + 1))} 秒` });
  }
  return { ...next, sub: { text: t`${level} → ${level + 1} 级` }, rows };
}
