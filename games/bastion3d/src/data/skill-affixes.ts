// Skill affixes (design/gear-rework.md 4.4): one per hero skill, only on weapons and trinkets, at most one per item.
// The value here is the T3 one; other tiers scale it by their range (data/affixes.ts AFFIX_TIERS). Balance changes
// go here.
import type { SkillKey } from './skills.ts';

/** label: what it raises, as the tip names it; v: the T3 value; step: rounding; pct: shown as a percentage; unit: after
 *  the number (秒, 米, 只). Each skill reads its own: heroes/*-skills.ts via gear/skill-gear.ts skillGear. */
export interface SkillAffixDef {
  label: string;
  v: number;
  step: number;
  pct?: boolean;
  unit?: string;
}

const TABLE = {
  pierce: { label: '伤害', v: 0.15, step: 0.01, pct: true },
  flare: { label: '半径', v: 0.5, step: 0.1, unit: '米' },
  aura: { label: '半径', v: 3, step: 0.5, unit: '米' },
  instinct: { label: '暴击几率', v: 0.03, step: 0.005, pct: true },
  dawn: { label: '冷却', v: -8, step: 1, unit: '秒' },
  stomp: { label: '眩晕', v: 0.3, step: 0.05, unit: '秒' },
  bulwark: { label: '持续', v: 1, step: 0.1, unit: '秒' },
  mend: { label: '每秒修复', v: 2, step: 0.5 },
  cleave: { label: '溅射', v: 0.1, step: 0.01, pct: true },
  unbowed: { label: '持续', v: 0.5, step: 0.1, unit: '秒' },
  windwalk: { label: '破隐一击倍率', v: 0.3, step: 0.05 },
  dash: { label: '击杀返还冷却', v: 0.15, step: 0.01, pct: true },
  critstrike: { label: '暴击几率', v: 0.04, step: 0.005, pct: true },
  bloodlust: { label: '吸血', v: 0.03, step: 0.005, pct: true },
  bladestorm: { label: '持续', v: 0.5, step: 0.1, unit: '秒' },
  frostnova: { label: '半径', v: 0.5, step: 0.1, unit: '米' },
  raiseghoul: { label: '同时存在', v: 1, step: 1, unit: '只' },
  frostmourne: { label: '触发几率', v: 0.06, step: 0.01, pct: true },
  deathaura: { label: '每秒回血', v: 3, step: 0.5 },
  frostwyrm: { label: '持续', v: 3, step: 0.5, unit: '秒' },
} as const satisfies Record<SkillKey, SkillAffixDef>;
export const SKILL_AFFIX: Readonly<Record<SkillKey, SkillAffixDef>> = TABLE;

export const SKILL_AFFIX_ROLL = {
  /** odds a purple weapon or trinket swaps one random affix for a skill affix; orange ones always carry one */
  purple: 0.25,
  /** the tier range a value is quoted at (T3's middle), so tier t scales v by its middle over this */
  t3Mid: 0.925,
} as const;
