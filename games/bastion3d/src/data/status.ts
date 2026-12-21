// Status effects: timed effects the sim puts on zombies or the hero (store: status.ts), and the lasting auras
// soldiers stand in (derived each frame, never stored). The HUD shows them as an icon row.

import { t } from '../i18n/t.ts';
import { FLAME_AURA, MOUNTAIN_LORD } from './caldera.ts';
import { HEAL } from './camp-heal.ts';
import { IDEF } from './items.ts';
import { LEGEND } from './legend.ts';
import { MUTATIONS } from './mutations.ts';
import { RUNE_DEF } from './runes.ts';
import { SETS } from './sets.ts';
import { SKILL } from './skills.ts';
import { STREAK_WINDOW } from './streak.ts';
import { SUMMON_GROWTH } from './summon-growth.ts';
import { SOLDIER } from './units.ts';

/** zombie: a packed column pair on Z; hero: G.hero.st; soldier / building: derived from its state each frame. */
type On = 'zombie' | 'hero' | 'soldier' | 'building' | 'mutation';
/** max: the longer of the running and the new time wins (and sets the sweep's full time); set: the new one wins. */
type Stack = 'max' | 'set';
/** When it runs down within a step: awake (as an awake zombie steps; not while `hold` runs), early (with the hero's
 *  skills, before zombies step) or late (at the end of the step). */
type Tick = 'awake' | 'early' | 'late';

/** How the HUD frames it: green buff, red debuff, gold aura (lasting, no timer). */
type Kind = 'buff' | 'debuff' | 'aura';

interface StatusDef {
  name: string;
  tip: string;
  kind: Kind;
  /** where it comes from, and how it ends early when it can (status tips) */
  from: string;
  cure?: string;
  /** a hud IconName (hud/status-row.tsx checks it) */
  icon: string;
  on: On;
  stack?: Stack;
  tick?: Tick;
  hold?: string;
}

/** Burning zombies (fire rain / flare ground sets it, `dur` s): `dps` of `atk` damage in hits every `tick` s; each
 *  burning zombie lights each not-burning neighbour within `radius` m with odds `spread` per s. Ground below `douse`
 *  m (shallows; `rainDouse` while it rains: the low ground floods) puts it out. Each burn tick it also lights one of
 *  the standing trees in the 3x3 cells around it, each tried with odds `treeLight` (× the weather's fireSpread). */
export const BURN = {
  dps: 12,
  dur: 4,
  tick: 0.5,
  atk: 'magic',
  radius: 1.2,
  spread: 0.3,
  treeLight: 0.1,
  /** Heat a burning zombie adds to a flammable building beside it per burn tick, × flammable × weather fireHeat. */
  bldHeat: 0.25,
  /** Odds per BURN.tick that a not-burning zombie standing on a burning free ground cell catches fire. */
  walk: 0.5,
  douse: -0.6,
  rainDouse: -0.15,
} as const;

const SOULS = SUMMON_GROWTH.souls;
const pct = (k: number): string => `${Math.round((1 - k) * 100)}%`;

/** Zombie rows first, in Z column order; a `hold` names an earlier row. */
export const STATUS = {
  stun: {
    name: t`眩晕`,
    tip: t`无法移动和攻击`,
    kind: 'debuff',
    from: t`${SKILL.stomp.name}、${SKILL.frostnova.name}等技能`,
    icon: 'status:stun',
    on: 'zombie',
    stack: 'max',
    tick: 'awake',
  },
  slow: {
    name: t`减速`,
    tip: t`移动速度降低 ${pct(SKILL.flare.slow)}（眩晕时不计时）`,
    kind: 'debuff',
    from: t`${SKILL.flare.name}、${SKILL.frostnova.name}等冰霜效果`,
    icon: 'status:slow',
    on: 'zombie',
    stack: 'max',
    tick: 'awake',
    hold: 'stun',
  },
  furnace: {
    name: FLAME_AURA.name,
    kind: 'aura',
    icon: 'status:burn',
    on: 'soldier',
    from: MOUNTAIN_LORD.name,
    tip: t`${FLAME_AURA.radius} 米内的敌军每秒失去 ${FLAME_AURA.flat} 点生命和最大生命的 ${FLAME_AURA.fraction * 100}%。首领免疫。`,
  },
  scorched: {
    name: t`灼烧`,
    kind: 'debuff',
    icon: 'status:burn',
    on: 'soldier',
    from: FLAME_AURA.name,
    tip: t`每秒失去 ${FLAME_AURA.flat} 点生命和最大生命的 ${FLAME_AURA.fraction * 100}%。`,
    cure: t`离开 ${FLAME_AURA.radius} 米光环范围`,
  },
  burn: {
    name: t`燃烧`,
    tip: t`每秒受到 ${BURN.dps} 点魔法伤害，并点燃身边 ${BURN.radius} 米内的僵尸`,
    kind: 'debuff',
    from: t`${SKILL.flare.name}、燃烧的地面与同伴`,
    cure: t`踏入积水`,
    icon: 'status:burn',
    on: 'zombie',
    stack: 'max',
    tick: 'awake',
  },
  ward: {
    name: t`黎明庇护`,
    tip: t`受到的伤害降低 ${pct(LEGEND.dawnplate.take)}`,
    kind: 'buff',
    from: LEGEND.dawnplate.name,
    icon: 'status:ward',
    on: 'hero',
    stack: 'set',
    tick: 'late',
  },
  bulwark: {
    name: t`盾墙`,
    tip: t`受到的伤害降低`,
    kind: 'buff',
    from: t`英雄技能`,
    icon: 'bulwark',
    on: 'hero',
    stack: 'set',
    tick: 'early',
  },
  unbowed: {
    name: t`不屈`,
    tip: t`不受伤害`,
    kind: 'buff',
    from: t`英雄技能`,
    icon: 'unbowed',
    on: 'hero',
    stack: 'set',
    tick: 'early',
  },
  windwalk: {
    name: t`疾风步`,
    tip: t`隐身且大幅加速，下一次近战攻击必出重击并斩出气浪`,
    kind: 'buff',
    from: t`英雄技能`,
    icon: 'windwalk',
    on: 'hero',
    stack: 'set',
    tick: 'early',
  },
  bladestorm: {
    name: t`剑刃风暴`,
    tip: t`无敌且高速旋转，持续绞杀周围僵尸`,
    kind: 'buff',
    from: t`英雄技能`,
    icon: 'bladestorm',
    on: 'hero',
    stack: 'set',
    tick: 'early',
  },
  frostwyrm: {
    name: t`冰霜巨龙`,
    tip: t`冰霜巨龙翱翔战场，持续喷吐寒冰吐息冻结僵尸`,
    kind: 'buff',
    from: t`英雄技能`,
    icon: 'frostwyrm',
    on: 'hero',
    stack: 'set',
    tick: 'early',
  },
  aura: {
    name: t`光环`,
    tip: t`攻击间隔缩短`,
    kind: 'aura',
    from: t`${SKILL.aura.name}或${SKILL.bloodlust.name}`,
    icon: 'aura',
    on: 'soldier',
  },
  deathaura: {
    name: t`死亡光环`,
    tip: t`移动速度提升并持续恢复生命；食尸鬼攻击更快`,
    kind: 'aura',
    from: SKILL.deathaura.name,
    icon: 'deathaura',
    on: 'soldier',
  },
  soulfire: {
    name: t`魂火`,
    tip: t`食尸鬼与冰霜巨龙每杀 ${SOULS.per} 只积 1 层，每层攻击与生命 +${Math.round(SOULS.step * 100)}%（最多 ${SOULS.max} 层）`,
    kind: 'aura',
    from: SKILL.raiseghoul.name,
    icon: 'raiseghoul',
    on: 'soldier',
  },
  guard: {
    name: t`坚壁`,
    tip: t`护甲 +${SETS.wall.armor}`,
    kind: 'aura',
    from: t`英雄的${SETS.wall.name}套装 3 件`,
    icon: 'set:wall:2',
    on: 'soldier',
  },
  haste: {
    name: t`嗜血极速`,
    tip: t`全军攻速提升，移速提升 25%`,
    kind: 'buff',
    from: `${IDEF.scrollHaste.name}、${RUNE_DEF.haste.name}`,
    icon: 'status:haste',
    on: 'soldier',
  },
  dmg2x: {
    name: t`双倍伤害`,
    tip: t`全军攻击伤害翻倍（×2）`,
    kind: 'buff',
    from: RUNE_DEF.dmg2x.name,
    icon: 'status:dmg2x',
    on: 'soldier',
  },
  fire: {
    name: t`着火`,
    tip: t`持续损失生命`,
    kind: 'debuff',
    from: t`燃烧的僵尸与火焰`,
    cure: t`水井`,
    icon: 'status:burn',
    on: 'building',
  },
  repair: {
    name: t`修理中`,
    tip: t`正在恢复生命`,
    kind: 'buff',
    from: t`修理指令`,
    icon: 'set:wall:2',
    on: 'building',
  },
  mend: {
    name: SKILL.mend.name,
    tip: t`持续恢复生命`,
    kind: 'aura',
    from: t`英雄技能${SKILL.mend.name}（士兵要有天赋）`,
    icon: 'mend',
    on: 'building',
  },
  wallset: {
    name: SETS.wall.name,
    tip: t`受到的伤害降低 ${pct(SETS.wall.bldTake)}`,
    kind: 'aura',
    from: t`英雄的${SETS.wall.name}套装 2 件`,
    icon: 'set:wall:1',
    on: 'building',
  },
  camp: {
    name: t`营地休整`,
    tip: t`每秒恢复最大生命的 ${HEAL.share * 100}%，指挥中心或水井旁为 ${HEAL.core * 100}%`,
    kind: 'buff',
    from: t`己方火光建筑或水井 ${HEAL.r} 米内`,
    cure: t`${HEAL.calm} 米内出现僵尸`,
    icon: 'stat:flame',
    on: 'soldier',
  },
  rest: {
    name: t`撤退休整`,
    tip: t`每秒恢复 ${Math.round(SOLDIER.restHeal * 100)}% 最大生命`,
    kind: 'buff',
    from: t`重伤撤回建筑`,
    cure: t`生命回到 ${Math.round(SOLDIER.restUntil * 100)}% 后返回岗位`,
    icon: 'mend',
    on: 'soldier',
  },
  streak: {
    name: t`连杀狂热`,
    tip: t`全军攻击伤害提高，连杀越多越高`,
    kind: 'buff',
    from: t`连续击杀僵尸`,
    cure: t`${STREAK_WINDOW} 秒内没有新的击杀`,
    icon: 'kills',
    on: 'soldier',
  },
  ...MUTATIONS,
} as const satisfies Record<string, StatusDef>;

export type StatusKey = keyof typeof STATUS;
type KeysOn<O extends On> = { [K in StatusKey]: (typeof STATUS)[K]['on'] extends O ? K : never }[StatusKey];
export type ZStatusKey = KeysOn<'zombie'>;
export type HeroStatusKey = KeysOn<'hero'>;

export const STATUS_KEYS = Object.keys(STATUS) as StatusKey[];
const keysOn = <K extends StatusKey>(on: On): K[] => STATUS_KEYS.filter((k) => STATUS[k].on === on) as K[];
export const Z_STATUS = keysOn<ZStatusKey>('zombie');
export const HERO_STATUS = keysOn<HeroStatusKey>('hero');
