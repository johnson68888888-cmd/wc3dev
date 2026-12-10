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
  /** stealth + speed boost; next melee blow breaks stealth for a guaranteed super-crit and shockwave slash */
  windwalk: {
    name: '疾风步',
    atkType: 'normal',
    use: 'self',
    learnAt: [1, 3, 5],
    cd: [12, 10, 8],
    dur: 6,
    spd: 1.65,
    mul: [2.8, 3.4, 4.0],
    r: 4.5,
    splash: 0.7,
    auto: { r: 10, n: 1 },
  },
  /** blink-slash up to `range` m toward target point, damaging zombies along the line and refunding cd per kill */
  dash: {
    name: '烈刃突袭',
    atkType: 'normal',
    use: 'point',
    learnAt: [1, 3, 5],
    cd: [9, 8, 7],
    range: 14,
    width: 2.4,
    dmg: [130, 200, 280],
    refund: 1.2,
    auto: { r: 13, n: 3 },
  },
  /** passive: adds `chance` to hero crit odds and `mul` to hero crit multiplier */
  critstrike: {
    name: '致命一击',
    use: 'passive',
    learnAt: [1, 3, 5],
    chance: [0.12, 0.2, 0.28],
    mul: [0.5, 1.0, 1.5],
  },
  /** passive aura: shortens attack interval within r m and gives the hero melee lifesteal */
  bloodlust: {
    name: '狂热战意',
    use: 'passive',
    learnAt: [1, 3, 5],
    r: 12,
    rate: [0.88, 0.8, 0.72],
    steal: [0.06, 0.1, 0.14],
  },
  /** ultimate: invulnerable whirlwind that shreds every zombie within r m every tick s and moves faster */
  bladestorm: {
    name: '剑刃风暴',
    atkType: 'chaos',
    use: 'self',
    ult: true,
    learnAt: [6, 10],
    cd: [55, 42],
    dur: [5, 6],
    r: 5.5,
    tick: 0.25,
    dmg: [75, 115],
    spd: 1.35,
    auto: { r: 6, n: 6, hurt: 0.35 },
  },
} as const satisfies Record<string, SkillDef & Record<string, unknown>>;
export type SkillKey = keyof typeof SKILL;
/** Skill order: card, panel, event payloads (the index). */
export const SKILL_KEYS = Object.keys(SKILL) as SkillKey[];
/** Skills with a damage number a talent can amplify. */
export type DmgSkill = 'pierce' | 'flare' | 'dawn' | 'stomp' | 'cleave' | 'dash' | 'bladestorm';

export {
  BLADE_TALENTS,
  IRON_TALENTS,
  PERK_VAL,
  TALENTS,
  type TalentDef,
  type TalentPerk,
  type TalentTier,
} from './talents.ts';
