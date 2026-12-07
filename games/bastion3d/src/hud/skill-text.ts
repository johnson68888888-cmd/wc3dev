// Hero skill and talent descriptions built from data/skills.ts (card tooltips, panel, DESIGN.md test).
import { SKILL, type SkillKey, type TalentDef } from '../data/skills.ts';
import { UDEF } from '../data/units.ts';

const per = (a: readonly number[], unit = ''): string => a.map((v) => `${v}${unit}`).join(' / ');
const pct = (f: number): string => `${Math.round(f * 100)}%`;
const cut = (a: readonly number[]): string =>
  per(
    a.map((r) => Math.round((1 - r) * 100)),
    '%',
  );

/** What skill `key` does, every level's numbers as '80 / 140 / 200'. */
export function skillTip(key: SkillKey): string {
  const cd = (a: readonly number[]): string => `冷却 ${per(a)} 秒`;
  switch (key) {
    case 'pierce': {
      const P = SKILL.pierce;
      return `射出一支贯穿箭，前方 ${P.len} 米直线上的僵尸各受 ${per(P.dmg)} 伤害。${cd(P.cd)}`;
    }
    case 'flare': {
      const F = SKILL.flare;
      const what = `每秒灼烧半径 ${per(F.r)} 米内的僵尸 ${per(F.dps)} 点，并减速 ${pct(1 - F.slow)}`;
      return `在 ${F.range} 米内一处降下火雨，${F.dur} 秒内${what}。${cd(F.cd)}`;
    }
    case 'aura':
      return `被动：${SKILL.aura.r} 米内的友军（含英雄）射击间隔缩短 ${cut(SKILL.aura.rate)}`;
    case 'instinct': {
      const I = SKILL.instinct;
      const odds = per(
        I.chance.map((c) => Math.round(c * 100)),
        '%',
      );
      return `被动：英雄的暴击几率 +${odds}（暴击造成 ${UDEF.hero.critMul} 倍伤害）`;
    }
    case 'dawn': {
      const D = SKILL.dawn;
      const what = `对 ${D.r} 米内的僵尸造成 ${per(D.dmg)} 伤害并击晕 ${D.stun} 秒（尸王不会被击晕），范围内士兵恢复 ${per(D.heal)} 生命`;
      return `终极技能，${per(D.learnAt)} 级自动领悟 / 强化：${what}。${cd(D.cd)}`;
    }
  }
}

const SKILL_NAME = { pierce: SKILL.pierce.name, flare: SKILL.flare.name, dawn: SKILL.dawn.name } as const;
/** What a talent does, as '生命 +150' or '穿刺箭伤害 +50%'. */
export function talentTip(t: TalentDef): string {
  const parts: string[] = [];
  if (t.hp) parts.push(`生命 +${t.hp}`);
  if (t.dmg) parts.push(`攻击 +${t.dmg}`);
  if (t.range) parts.push(`射程 +${t.range}`);
  if (t.rate) parts.push(`射击间隔缩短 ${pct(1 - t.rate)}`);
  for (const [k, m] of Object.entries(t.amp ?? {}))
    parts.push(`${SKILL_NAME[k as keyof typeof SKILL_NAME]}伤害 +${pct(m - 1)}`);
  if (t.auraR) parts.push(`${SKILL.aura.name}范围 +${t.auraR} 米`);
  if (t.cdMul) parts.push(`所有技能冷却缩短 ${pct(1 - t.cdMul)}`);
  if (t.crit) parts.push(`暴击几率 +${pct(t.crit)}`);
  return parts.join('，');
}
