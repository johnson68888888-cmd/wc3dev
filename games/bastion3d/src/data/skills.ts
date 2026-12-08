// Hero skills and talents of every hero kind: four learnable skills, the ultimate learnt by level, talent picks.
// Balance changes go here.

import type { AtkType } from './damage.ts';

/** How a skill is used: aimed at a point, cast at once around the hero, or always on. */
type SkillUse = 'point' | 'self' | 'passive';

/** Autocast rule (hero-autocast.ts): with the toggle on and the cooldown ready, the hero casts the skill when at least
 *  `n` awake zombies are within r m of it, or (with `hurt`) the hero or a soldier within r m is below hurt × its full
 *  hp. Point skills aim at the nearest awake zombie within r m. */
export interface AutoRule {
  r: number;
  n: number;
  hurt?: number;
}

/** Per-level numbers are arrays indexed by skill level − 1. learnAt[k]: the hero level that level k + 1 needs. */
export interface SkillDef {
  name: string;
  use: SkillUse;
  learnAt: readonly number[];
  /** learnt by itself at the levels in learnAt (no skill points) */
  ult?: boolean;
  /** cooldown s per level */
  cd?: readonly number[];
  /** WC3 attack type of its damage (DmgSkill) */
  atkType?: AtkType;
  /** every non-passive skill has one */
  auto?: AutoRule;
}

export const SKILL = {
  /** an arrow from the hero toward the point: every zombie whose body touches the line of length `len` m */
  pierce: {
    name: '穿刺箭',
    atkType: 'pierce',
    use: 'point',
    learnAt: [1, 3, 5],
    cd: [10, 9, 8],
    dmg: [80, 140, 200],
    len: 22,
    width: 1.2,
    auto: { r: 20, n: 1 },
  },
  /** a burning patch at a point within `range` m: dps every `tick` s for `dur` s, and zombies in it walk at `slow` */
  flare: {
    name: '火雨',
    atkType: 'chaos',
    use: 'point',
    learnAt: [1, 3, 5],
    cd: [16, 15, 14],
    range: 22,
    r: [4, 4.5, 5],
    dps: [20, 30, 40],
    dur: 5,
    tick: 0.5,
    slow: 0.6,
    auto: { r: 20, n: 3 },
  },
  /** soldiers (the hero too) within r m of the living hero shoot with `rate` × their seconds per shot */
  aura: { name: '守夜光环', use: 'passive', learnAt: [1, 3, 5], r: 12, rate: [0.9, 0.8, 0.7] },
  /** adds `chance` to the hero's crit odds (a crit deals the hero's critMul × damage; combat-stats.ts) */
  instinct: { name: '猎手本能', use: 'passive', learnAt: [1, 3, 5], chance: [0.1, 0.15, 0.2] },
  /** ultimate: damage and stun every zombie within r m (the boss is not stunned), heal soldiers within r m */
  dawn: {
    name: '破晓',
    atkType: 'chaos',
    use: 'self',
    ult: true,
    learnAt: [6, 10],
    cd: [60, 45],
    r: 15,
    dmg: [300, 450],
    stun: 2,
    heal: [150, 250],
    auto: { r: 15, n: 8, hurt: 0.5 },
  },
  /** damage and stun every zombie whose body is within r m of the hero (the boss takes the damage, no stun) */
  stomp: {
    name: '震地',
    atkType: 'siege',
    use: 'self',
    learnAt: [1, 3, 5],
    cd: [6, 5.5, 5],
    r: [7, 7.5, 8],
    dmg: [100, 160, 220],
    stun: [1.5, 2, 2.5],
    auto: { r: 7, n: 3 },
  },
  /** for dur s the hero takes `take` × damage, and awake zombies within r m go for the hero (taunt) */
  bulwark: {
    name: '盾墙',
    use: 'self',
    learnAt: [1, 3, 5],
    cd: [18, 16, 14],
    dur: [4, 5, 6],
    take: [0.7, 0.6, 0.5],
    r: 10,
    auto: { r: 10, n: 5, hurt: 0.5 },
  },
  /** finished buildings within r m of the living hero regain hps hp a second */
  mend: { name: '修补光环', use: 'passive', learnAt: [1, 3, 5], r: 12, hps: [4, 8, 12] },
  /** each melee hit of the hero also deals pct × its damage to the other zombies within r m of its target */
  cleave: { name: '顺劈', use: 'passive', atkType: 'normal', learnAt: [1, 3, 5], r: 2.5, pct: [0.6, 0.9, 1.2] },
  /** ultimate: the hero takes no damage for dur s, and awake zombies within r m go for the hero (taunt) */
  unbowed: {
    name: '不屈',
    use: 'self',
    ult: true,
    learnAt: [6, 10],
    cd: [75, 60],
    dur: [4, 6],
    r: 14,
    auto: { r: 14, n: 10, hurt: 0.3 },
  },
} as const satisfies Record<string, SkillDef & Record<string, unknown>>;
export type SkillKey = keyof typeof SKILL;
/** Skill order: card, panel, event payloads (the index). */
export const SKILL_KEYS = Object.keys(SKILL) as SkillKey[];
/** Skills with a damage number a talent can amplify. */
export type DmgSkill = 'pierce' | 'flare' | 'dawn' | 'stomp' | 'cleave';

/** One talent: stat bonuses like an item's (rate multiplies seconds per shot), plus skill changes. */
export interface TalentDef {
  name: string;
  hp?: number;
  dmg?: number;
  range?: number;
  rate?: number;
  armor?: number;
  /** multiplies a skill's damage */
  amp?: Partial<Record<DmgSkill, number>>;
  /** adds m to the radius of the hero's aura (aura, mend) */
  auraR?: number;
  /** multiplies every skill cooldown */
  cdMul?: number;
  /** adds to the hero's crit odds, like an item */
  crit?: number;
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
      { name: '坚韧', hp: 150 },
      { name: '远射', range: 3 },
    ],
  },
  {
    at: 5,
    picks: [
      { name: '贯穿', amp: { pierce: 1.5 } },
      { name: '余烬', amp: { flare: 1.5 } },
    ],
  },
  {
    at: 7,
    picks: [
      { name: '广域', auraR: 6 },
      { name: '速射', rate: 0.8 },
    ],
  },
  {
    at: 9,
    picks: [
      { name: '沉着', cdMul: 0.75 },
      { name: '致命', crit: 0.1 },
    ],
  },
] as const satisfies readonly TalentTier[];
/** The iron guard's talent tiers (data/hero.ts HEROES). */
export const IRON_TALENTS = [
  {
    at: 3,
    picks: [
      { name: '铁壁', hp: 250 },
      { name: '重铠', armor: 3 },
    ],
  },
  {
    at: 5,
    picks: [
      { name: '余震', amp: { stomp: 1.5 } },
      { name: '裂甲', amp: { cleave: 1.5 } },
    ],
  },
  {
    at: 7,
    picks: [
      { name: '匠心', auraR: 6 },
      { name: '迅击', rate: 0.8 },
    ],
  },
  {
    at: 9,
    picks: [
      { name: '坚守', cdMul: 0.75 },
      { name: '重锤', dmg: 20 },
    ],
  },
] as const satisfies readonly TalentTier[];
