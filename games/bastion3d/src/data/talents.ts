// Hero talent tiers and transformative WC3 perks for every hero kind (re-exported by data/skills.ts).

import type { DmgSkill } from './skills.ts';

/** Transformative WC3 mechanic unlocked by a talent pick. */
export type TalentPerk =
  | 'killHeal'
  | 'multishot'
  | 'pierceBoom'
  | 'meteor'
  | 'auraCrit'
  | 'frostTip'
  | 'killReset'
  | 'critBoom'
  | 'thorns'
  | 'aftershock'
  | 'cleaveLeech'
  | 'mendBoost'
  | 'stunBlow'
  | 'avatar'
  | 'windNova'
  | 'dashReset'
  | 'bladeWave'
  | 'stormPull'
  | 'frostArmor'
  | 'ghoulFrenzy'
  | 'novaShatter'
  | 'soulHarvest'
  | 'deathDecay'
  | 'runeBlade'
  | 'wyrmStorm';

/** Tuning values for every transformative talent perk. */
export const PERK_VAL = {
  killHeal: 8,
  multishot: { n: 1, r: 7, pct: 0.6 },
  pierceBoom: { hits: 4, r: 3.2, pct: 0.45 },
  meteor: { dmg: 85, stun: 1 },
  auraCrit: 0.08,
  frostTip: { r: 2, dur: 1.8 },
  killReset: 0.25,
  critBoom: { r: 2.8, pct: 0.35 },
  thorns: { r: 5, dmg: 22, tick: 1 },
  aftershock: { delay: 1, pct: 0.45 },
  cleaveLeech: { r: 1, steal: 0.06 },
  mendBoost: 8,
  stunBlow: { chance: 0.18, dur: 0.8 },
  avatar: { dmgMul: 1.35, scale: 1.3 },
  windNova: { r: 1.5, stun: 1 },
  dashReset: 4,
  bladeWave: { r: 3.2, pct: 0.4 },
  stormPull: { r: 5.5, spd: 3.5 },
  frostArmor: { dmg: 18, slow: 2.5 },
  ghoulFrenzy: { hpMul: 1.4, rateMul: 0.75 },
  novaShatter: 0.35,
  soulHarvest: { heal: 28, r: 3, pct: 0.65 },
  deathDecay: { dps: 10, tick: 0.5, slow: 1.5 },
  runeBlade: 0.12,
  wyrmStorm: { stunAdd: 0.5, targets: 2 },
} as const;

/** One talent: stat bonuses like an item's (rate multiplies seconds per shot), plus skill changes and perks. */
export interface TalentDef {
  name: string;
  hp?: number;
  dmg?: number;
  range?: number;
  spd?: number;
  rate?: number;
  armor?: number;
  /** multiplies a skill's damage */
  amp?: Partial<Record<DmgSkill, number>>;
  /** adds m to the radius of the hero's aura (aura, mend, bloodlust) */
  auraR?: number;
  /** multiplies every skill cooldown */
  cdMul?: number;
  /** adds to the hero's crit odds, like an item */
  crit?: number;
  /** adds to the hero's crit multiplier */
  critMul?: number;
  /** transformative mechanic unlocked by this talent */
  perk?: TalentPerk;
}

/** A talent tier: reaching level `at` lets the player pick one of two, for good. */
export interface TalentTier {
  at: number;
  picks: readonly [TalentDef, TalentDef];
}

/** The watcher's talent tiers (data/hero.ts HEROES). */
export const TALENTS = [
  {
    at: 3,
    picks: [
      { name: '坚韧', hp: 150, perk: 'killHeal' },
      { name: '远射', range: 3, perk: 'multishot' },
    ],
  },
  {
    at: 5,
    picks: [
      { name: '贯穿', amp: { pierce: 1.25 }, perk: 'pierceBoom' },
      { name: '余烬', amp: { flare: 1.25 }, perk: 'meteor' },
    ],
  },
  {
    at: 7,
    picks: [
      { name: '广域', auraR: 5, perk: 'auraCrit' },
      { name: '速射', rate: 0.85, perk: 'frostTip' },
    ],
  },
  {
    at: 9,
    picks: [
      { name: '沉着', cdMul: 0.85, perk: 'killReset' },
      { name: '致命', crit: 0.08, critMul: 0.35, perk: 'critBoom' },
    ],
  },
] as const satisfies readonly TalentTier[];

/** The iron guard's talent tiers (data/hero.ts HEROES). */
export const IRON_TALENTS = [
  {
    at: 3,
    picks: [
      { name: '铁壁', hp: 250, perk: 'thorns' },
      { name: '重铠', armor: 3, perk: 'killHeal' },
    ],
  },
  {
    at: 5,
    picks: [
      { name: '余震', amp: { stomp: 1.25 }, perk: 'aftershock' },
      { name: '裂甲', amp: { cleave: 1.25 }, perk: 'cleaveLeech' },
    ],
  },
  {
    at: 7,
    picks: [
      { name: '匠心', auraR: 5, perk: 'mendBoost' },
      { name: '迅击', rate: 0.85, perk: 'stunBlow' },
    ],
  },
  {
    at: 9,
    picks: [
      { name: '坚守', cdMul: 0.85, perk: 'killReset' },
      { name: '重锤', dmg: 16, perk: 'avatar' },
    ],
  },
] as const satisfies readonly TalentTier[];

/** The blademaster's talent tiers (data/hero.ts HEROES). */
export const BLADE_TALENTS = [
  {
    at: 3,
    picks: [
      { name: '疾影', spd: 0.8, perk: 'windNova' },
      { name: '血战', hp: 180, perk: 'killHeal' },
    ],
  },
  {
    at: 5,
    picks: [
      { name: '连斩', amp: { dash: 1.25 }, perk: 'dashReset' },
      { name: '剑气', crit: 0.08, perk: 'bladeWave' },
    ],
  },
  {
    at: 7,
    picks: [
      { name: '嗜血', auraR: 5, perk: 'auraCrit' },
      { name: '无双', rate: 0.85, perk: 'stormPull' },
    ],
  },
  {
    at: 9,
    picks: [
      { name: '残影', cdMul: 0.85, perk: 'killReset' },
      { name: '剑神', dmg: 18, critMul: 0.45, perk: 'critBoom' },
    ],
  },
] as const satisfies readonly TalentTier[];

/** The frost knight's talent tiers (data/hero.ts HEROES). */
export const LICH_TALENTS = [
  {
    at: 3,
    picks: [
      { name: '冰甲', hp: 160, armor: 3, perk: 'frostArmor' },
      { name: '死灵潮', spd: 0.5, perk: 'ghoulFrenzy' },
    ],
  },
  {
    at: 5,
    picks: [
      { name: '极寒', amp: { frostnova: 1.25 }, perk: 'novaShatter' },
      { name: '噬魂', amp: { frostmourne: 1.3 }, perk: 'soulHarvest' },
    ],
  },
  {
    at: 7,
    picks: [
      { name: '凋零', auraR: 5, perk: 'deathDecay' },
      { name: '符文速', rate: 0.85, perk: 'runeBlade' },
    ],
  },
  {
    at: 9,
    picks: [
      { name: '永冬', cdMul: 0.85, perk: 'killReset' },
      { name: '冰龙王', dmg: 18, amp: { frostwyrm: 1.3 }, perk: 'wyrmStorm' },
    ],
  },
] as const satisfies readonly TalentTier[];
