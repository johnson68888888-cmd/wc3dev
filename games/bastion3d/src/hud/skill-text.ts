// Hero skill and talent descriptions built from data/skills.ts (card tooltips, panel, DESIGN.md test).
import { type AutoRule, SKILL, type SkillDef, type SkillKey, type TalentDef } from '../data/skills.ts';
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
    case 'stomp': {
      const S = SKILL.stomp;
      return `猛击地面，对 ${per(S.r)} 米内的僵尸造成 ${per(S.dmg)} 伤害并击晕 ${per(S.stun)} 秒（尸王不会被击晕）。${cd(S.cd)}`;
    }
    case 'bulwark': {
      const B = SKILL.bulwark;
      const what = `受到的伤害减少 ${cut(B.take)}，${B.r} 米内的僵尸转而攻击英雄`;
      return `举盾 ${per(B.dur)} 秒：${what}（尸王不受嘲讽）。${cd(B.cd)}`;
    }
    case 'mend':
      return `被动：英雄 ${SKILL.mend.r} 米内已建成的建筑每秒恢复 ${per(SKILL.mend.hps)} 生命`;
    case 'cleave': {
      const C = SKILL.cleave;
      return `被动：英雄每次近战攻击，目标 ${C.r} 米内的其他僵尸受到 ${per(
        C.pct.map((f) => Math.round(f * 100)),
        '%',
      )} 的伤害`;
    }
    case 'unbowed': {
      const U = SKILL.unbowed;
      const what = `${per(U.dur)} 秒内不受伤害，${U.r} 米内的僵尸转而攻击英雄（尸王不受嘲讽）`;
      return `终极技能，${per(U.learnAt)} 级自动领悟 / 强化：${what}。${cd(U.cd)}`;
    }
  }
}

/** When autocast casts skill `key` (its data rule), '' for a passive. */
export function autoTip(key: SkillKey): string {
  const d: SkillDef = SKILL[key];
  const a: AutoRule | undefined = d.auto;
  if (!a) return '';
  const hurt = a.hurt === undefined ? '' : `，或英雄 / ${a.r} 米内的士兵生命低于 ${pct(a.hurt)}`;
  const aim = d.use === 'point' ? '，对准最近的僵尸' : '';
  return `冷却好后，${a.r} 米内醒着的僵尸至少 ${a.n} 个${hurt}时施放${aim}`;
}

/** What a talent does, as '生命 +150' or '穿刺箭伤害 +50%'; auraR names the hero's aura skill `aura`. */
export function talentTip(t: TalentDef, aura: SkillKey = 'aura'): string {
  const parts: string[] = [];
  if (t.hp) parts.push(`生命 +${t.hp}`);
  if (t.dmg) parts.push(`攻击 +${t.dmg}`);
  if (t.range) parts.push(`射程 +${t.range}`);
  if (t.armor) parts.push(`护甲 +${t.armor}`);
  if (t.rate) parts.push(`攻击间隔缩短 ${pct(1 - t.rate)}`);
  for (const [k, m] of Object.entries(t.amp ?? {})) parts.push(`${SKILL[k as SkillKey].name}伤害 +${pct(m - 1)}`);
  if (t.auraR) parts.push(`${SKILL[aura].name}范围 +${t.auraR} 米`);
  if (t.cdMul) parts.push(`所有技能冷却缩短 ${pct(1 - t.cdMul)}`);
  if (t.crit) parts.push(`暴击几率 +${pct(t.crit)}`);
  return parts.join('，');
}
