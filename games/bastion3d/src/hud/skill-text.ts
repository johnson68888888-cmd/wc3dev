// Hero skill and talent descriptions built from data/skills.ts (card tooltips, panel, DESIGN.md test).

import { SKILL_AFFIX } from '../data/skill-affixes.ts';
import {
  type AutoRule,
  PERK_VAL,
  SKILL,
  type SkillDef,
  type SkillKey,
  type TalentDef,
  type TalentPerk,
} from '../data/skills.ts';
import { SUMMON_GROWTH } from '../data/summon-growth.ts';
import { UDEF } from '../data/units.ts';
import { t } from '../i18n/t.ts';
import { pctOf } from './format.ts';

const per = (a: readonly number[], unit = ''): string => a.map((v) => `${v}${unit}`).join(' / ');
const cut = (a: readonly number[]): string =>
  per(
    a.map((r) => Math.round((1 - r) * 100)),
    '%',
  );

/** Off while skillBody builds a tip without its cooldown (the live card shows the cooldown on its own). */
let withCd = true;
const cd = (a: readonly number[]): string => (withCd ? t`冷却 ${per(a)} 秒` : '');
const pcts = (a: readonly number[]): string =>
  per(
    a.map((v) => Math.round(v * 100)),
    '%',
  );

const SKILL_TIPS: Record<SkillKey, () => string> = {
  pierce: () =>
    t`射出一支贯穿箭，前方 ${SKILL.pierce.len} 米直线上的僵尸各受 ${per(SKILL.pierce.dmg)} 伤害。${cd(SKILL.pierce.cd)}`,
  flare: () => {
    const F = SKILL.flare;
    const burn = t`每秒灼烧半径 ${per(F.r)} 米内的僵尸 ${per(F.dps)} 点，并减速 ${pctOf(1 - F.slow)}`;
    return t`在 ${F.range} 米内一处降下火雨，${F.dur} 秒内${burn}。${cd(F.cd)}`;
  },
  aura: () => t`被动：${SKILL.aura.r} 米内的友军（含英雄）射击间隔缩短 ${cut(SKILL.aura.rate)}`,
  instinct: () => t`被动：英雄的暴击几率 +${pcts(SKILL.instinct.chance)}（暴击造成 ${UDEF.hero.critMul} 倍伤害）`,
  dawn: () => {
    const D = SKILL.dawn;
    const hit = t`对 ${D.r} 米内的僵尸造成 ${per(D.dmg)} 伤害并击晕 ${D.stun} 秒（尸王不会被击晕）`;
    return t`终极技能，${per(D.learnAt)} 级自动领悟 / 强化：${hit}，范围内士兵恢复 ${per(D.heal)} 生命。${cd(D.cd)}`;
  },
  stomp: () => {
    const S = SKILL.stomp;
    return t`猛击地面，对 ${per(S.r)} 米内的僵尸造成 ${per(S.dmg)} 伤害并击晕 ${per(S.stun)} 秒（尸王不会被击晕）。${cd(S.cd)}`;
  },
  bulwark: () => {
    const B = SKILL.bulwark;
    return t`举盾 ${per(B.dur)} 秒：受到的伤害减少 ${cut(B.take)}，${B.r} 米内的僵尸转而攻击英雄（尸王不受嘲讽）。盾圈推开并挡住小体型僵尸，英雄不会被推动。${cd(B.cd)}`;
  },
  mend: () => t`被动：英雄 ${SKILL.mend.r} 米内已建成的建筑每秒恢复 ${per(SKILL.mend.hps)} 生命`,
  cleave: () => t`被动：英雄每次近战攻击，目标 ${SKILL.cleave.r} 米内的其他僵尸受到 ${pcts(SKILL.cleave.pct)} 的伤害`,
  unbowed: () => {
    const U = SKILL.unbowed;
    const [at, dur, wait] = [per(U.learnAt), per(U.dur), cd(U.cd)];
    return t`终极技能，${at} 级自动领悟 / 强化：${dur} 秒内不受伤害，${U.r} 米内的僵尸转而攻击英雄（尸王不受嘲讽）。盾圈推开并挡住小体型僵尸，英雄不会被推动。${wait}`;
  },
  windwalk: () => {
    const W = SKILL.windwalk;
    return t`隐身 ${W.dur} 秒并加速 ${pctOf(W.spd - 1)}，下次近战攻击必出 ${per(W.mul, t`倍`)}重击并斩出 ${W.r} 米气浪。${cd(W.cd)}`;
  },
  dash: () => {
    const D = SKILL.dash;
    return t`向目标方向突进最多 ${D.range} 米，斩击沿途僵尸造成 ${per(D.dmg)} 伤害，每击杀 1 只缩减 ${D.refund} 秒冷却。${cd(D.cd)}`;
  },
  critstrike: () =>
    t`被动：英雄暴击几率 +${pcts(SKILL.critstrike.chance)}，暴击倍率 +${per(SKILL.critstrike.mul, t`倍`)}`,
  bloodlust: () =>
    t`被动：${SKILL.bloodlust.r} 米内友军攻击间隔缩短 ${cut(SKILL.bloodlust.rate)}，英雄近战吸血 ${pcts(SKILL.bloodlust.steal)}`,
  bladestorm: () => {
    const B = SKILL.bladestorm;
    const spin = t`无敌并加速 ${pctOf(B.spd - 1)} 旋转 ${per(B.dur)} 秒，每 ${B.tick} 秒对 ${B.r} 米内僵尸造成 ${per(B.dmg)} 伤害`;
    return t`终极技能，${per(B.learnAt)} 级自动领悟 / 强化：${spin}。${cd(B.cd)}`;
  },
  frostnova: () => {
    const N = SKILL.frostnova;
    const hit = t`对 ${per(N.r)} 米内僵尸造成 ${per(N.dmg)} 魔法伤害、冰冻 ${per(N.stun)} 秒并减速 ${N.slow} 秒（尸王不会被冰冻）`;
    return t`在 ${N.range} 米内爆发寒冰新星，${hit}。${cd(N.cd)}`;
  },
  raiseghoul: () => {
    const R = SKILL.raiseghoul;
    const claw = t`攻击减速目标 ${R.claw} 秒`;
    const burst = t`倒下或消散时霜爆，对 ${R.burstR} 米内僵尸造成 ${per(R.burst)} 魔法伤害并减速 ${R.burstSlow} 秒`;
    const grow = t`继承骑士的部分生命、攻击、护甲与暴击，随智力与魂火成长`;
    return t`在身旁召唤 ${per(R.count)} 只食尸鬼作战 ${R.dur} 秒（同时最多 ${R.max} 只，不占人口）。${claw}；${burst}。${grow}。${cd(R.cd)}`;
  },
  frostmourne: () => {
    const F = SKILL.frostmourne;
    const eff = t`额外造成 ${per(F.dmg)} 魔法伤害、冰冻目标 ${per(F.dur)} 秒并减速周围 ${F.r} 米僵尸 ${F.slow} 秒`;
    return t`被动：近战攻击有 ${pcts(F.chance)} 几率触发寒冰之力，${eff}`;
  },
  deathaura: () => {
    const A = SKILL.deathaura;
    const spd = per(
      A.spd.map((v) => Math.round((v - 1) * 100)),
      '%',
    );
    const rate = per(
      A.ghoulRate.map((v) => Math.round((1 / v - 1) * 100)),
      '%',
    );
    return t`被动光环：${A.r} 米内友军与食尸鬼移速 +${spd}，每秒恢复 ${per(A.hps)} 生命；食尸鬼攻速 +${rate}`;
  },
  frostwyrm: () => {
    const W = SKILL.frostwyrm;
    const hero = Math.round(SUMMON_GROWTH.wyrmHeroDmg * 100);
    const dmg = t`${per(W.dmg)} + 骑士攻击 ${hero}% 魔法伤害（可暴击）`;
    const breath = t`每 ${W.rate} 秒喷吐寒冰吐息，对 ${W.r} 米内僵尸造成 ${dmg}、冰冻 ${W.stun} 秒并减速 ${W.slow} 秒`;
    return t`终极技能，${per(W.learnAt)} 级自动领悟 / 强化：召唤飞行冰霜巨龙作战 ${per(W.dur)} 秒，${breath}。${cd(W.cd)}`;
  },
};

/** What skill `key` does, every level's numbers as '80 / 140 / 200'. */
export const skillTip = (key: SkillKey): string => SKILL_TIPS[key]();

/** A skill's description without its cooldown sentence or 被动 prefix (the live card states both). */
export function skillBody(key: SkillKey): string {
  withCd = false;
  const text = SKILL_TIPS[key]();
  withCd = true;
  const passive = t`被动：`;
  return (text.startsWith(passive) ? text.slice(passive.length) : text).replace(/[\u3002.]\s*$/, '');
}

/** When autocast casts skill `key` (its data rule), '' for a passive. */
export function autoTip(key: SkillKey): string {
  const d: SkillDef = SKILL[key];
  const a: AutoRule | undefined = d.auto;
  if (!a) return '';
  const hurt = a.hurt === undefined ? '' : t`，或英雄 / ${a.r} 米内的士兵生命低于 ${pctOf(a.hurt)}`;
  const aim = d.use === 'point' ? t`，对准最近的僵尸` : '';
  return t`冷却好后，${a.r} 米内醒着的僵尸至少 ${a.n} 个${hurt}时施放${aim}`;
}

const P = PERK_VAL;
const PERK_TEXT: Record<TalentPerk, string> = {
  killHeal: t`英雄击杀僵尸恢复 ${P.killHeal} 生命`,
  multishot: t`普攻额外分裂 ${P.multishot.n} 箭（${pctOf(P.multishot.pct)} 伤害）`,
  pierceBoom: t`穿刺箭命中 ≥${P.pierceBoom.hits} 只冷却减半并在落点爆破`,
  meteor: t`火雨落下时砸下陨石造成 ${P.meteor.dmg} 伤害并晕 ${P.meteor.stun} 秒`,
  auraCrit: t`光环内友军暴击率 +${pctOf(P.auraCrit)}`,
  frostTip: t`普攻减速目标 ${P.frostTip.r} 米内僵尸 ${P.frostTip.dur} 秒`,
  killReset: t`英雄每击杀 1 只缩减非终极技能冷却 ${P.killReset} 秒`,
  critBoom: t`英雄暴击引发 ${P.critBoom.r} 米冲击波（${pctOf(P.critBoom.pct)} 伤害）`,
  thorns: t`盾墙/不屈期间每秒向 ${P.thorns.r} 米内反震 ${P.thorns.dmg} 伤害`,
  aftershock: t`震地 ${P.aftershock.delay} 秒后触发 ${pctOf(P.aftershock.pct)} 伤害余震`,
  cleaveLeech: t`顺劈范围 +${P.cleaveLeech.r} 米，英雄攻击吸血 ${pctOf(P.cleaveLeech.steal)}`,
  mendBoost: t`修补光环同时每秒治疗友军士兵 ${P.mendBoost} 生命`,
  stunBlow: t`近战攻击 ${pctOf(P.stunBlow.chance)} 几率击晕目标 ${P.stunBlow.dur} 秒`,
  avatar: t`不屈期间天神下凡：体型增大且攻击 +${pctOf(P.avatar.dmgMul - 1)}`,
  windNova: t`疾风步破隐范围 +${P.windNova.r} 米并击晕 ${P.windNova.stun} 秒`,
  dashReset: t`烈刃突袭击杀 ≥${P.dashReset} 只冷却减半（最低 2.5 秒）`,
  bladeWave: t`英雄暴击斩出 ${P.bladeWave.r} 米剑气（${pctOf(P.bladeWave.pct)} 伤害）`,
  stormPull: t`剑刃风暴持续将 ${P.stormPull.r} 米内僵尸拉向中心`,
  frostArmor: t`攻击霜誓骑士的僵尸被减速 ${P.frostArmor.slow} 秒并受 ${P.frostArmor.dmg} 寒冰伤害`,
  ghoulFrenzy: t`食尸鬼生命 +${pctOf(P.ghoulFrenzy.hpMul - 1)}、攻速 +${pctOf(1 - P.ghoulFrenzy.rateMul)}`,
  novaShatter: t`霜冻新星对减速或冰冻僵尸额外造成 ${pctOf(P.novaShatter)} 碎冰伤害`,
  soulHarvest: t`霜誓符剑冰冻时恢复 ${P.soulHarvest.heal} 生命并向 ${P.soulHarvest.r} 米内溅射 ${pctOf(P.soulHarvest.pct)} 寒冰伤害`,
  deathDecay: t`死亡光环同时每秒对范围内僵尸造成 ${P.deathDecay.dps} 魔法伤害并减速，行军中的僵尸受击后会追击骑士`,
  runeBlade: t`霜誓符剑触发冰冻几率 +${pctOf(P.runeBlade)}`,
  wyrmStorm: t`冰霜巨龙吐息冰冻时间 +${P.wyrmStorm.stunAdd} 秒，且每次同时吐息 ${P.wyrmStorm.targets} 个目标`,
};

/** What a talent does, including stats and transformative WC3 perk. */
export function talentTip(tal: TalentDef, aura: SkillKey = 'aura'): string {
  const parts: string[] = [];
  if (tal.hp) parts.push(t`生命 +${tal.hp}`);
  if (tal.dmg) parts.push(t`攻击 +${tal.dmg}`);
  if (tal.range) parts.push(t`射程 +${tal.range}`);
  if (tal.spd) parts.push(t`移速 +${tal.spd}`);
  if (tal.armor) parts.push(t`护甲 +${tal.armor}`);
  if (tal.rate) parts.push(t`攻击间隔缩短 ${pctOf(1 - tal.rate)}`);
  for (const [k, m] of Object.entries(tal.amp ?? {})) parts.push(t`${SKILL[k as SkillKey].name}伤害 +${pctOf(m - 1)}`);
  if (tal.auraR) parts.push(t`${SKILL[aura].name}范围 +${tal.auraR} 米`);
  if (tal.cdMul) parts.push(t`所有技能冷却缩短 ${pctOf(1 - tal.cdMul)}`);
  if (tal.crit) parts.push(t`暴击几率 +${pctOf(tal.crit)}`);
  if (tal.critMul) parts.push(t`暴击伤害 +${pctOf(tal.critMul)}`);
  if (tal.perk) parts.push(PERK_TEXT[tal.perk]);
  return parts.join(t`，`);
}

/** Skill k's gear affix of value v (data/skill-affixes.ts), e.g. '穿刺箭：伤害 +15%'. */
export function skillAffixText(k: SkillKey, v: number): string {
  const a = SKILL_AFFIX[k];
  const n = a.pct ? `${+(v * 100).toFixed(1)}%` : `${+v.toFixed(2)}${a.unit ?? ''}`;
  return t`${SKILL[k].name}：${a.label} ${v > 0 ? '+' : ''}${n}`;
}
