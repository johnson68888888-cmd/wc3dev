// Hero skills and talents of every hero kind: four learnable skills, the ultimate learnt by level, talent picks.
// Balance changes go here.

import { t } from '../i18n/t.ts';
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
    name: t`穿刺箭`,
    atkType: 'pierce',
    use: 'point',
    learnAt: [1, 3, 5],
    cd: [11, 10, 9],
    dmg: [55, 95, 135],
    len: 20,
    width: 1.1,
    auto: { r: 20, n: 1 },
  },
  /** a burning patch at a point within `range` m: dps every `tick` s for `dur` s, and zombies in it walk at `slow` */
  flare: {
    name: t`火雨`,
    atkType: 'chaos',
    use: 'point',
    learnAt: [1, 3, 5],
    cd: [18, 17, 16],
    range: 20,
    r: [3.5, 4, 4.5],
    dps: [14, 21, 28],
    dur: 5,
    tick: 0.5,
    slow: 0.6,
    auto: { r: 20, n: 3 },
  },
  /** soldiers (the hero too) within r m of the living hero shoot with `rate` × their seconds per shot */
  aura: { name: t`守夜光环`, use: 'passive', learnAt: [1, 3, 5], r: 12, rate: [0.92, 0.85, 0.78] },
  /** adds `chance` to the hero's crit odds (a crit deals the hero's critMul × damage; combat-stats.ts) */
  instinct: { name: t`猎手本能`, use: 'passive', learnAt: [1, 3, 5], chance: [0.08, 0.13, 0.18] },
  /** ultimate: damage and stun every zombie within r m (the boss is not stunned), heal soldiers within r m */
  dawn: {
    name: t`破晓`,
    atkType: 'chaos',
    use: 'self',
    ult: true,
    learnAt: [6, 10],
    cd: [75, 60],
    r: 13,
    dmg: [180, 280],
    stun: 1.75,
    heal: [110, 180],
    auto: { r: 13, n: 8, hurt: 0.5 },
  },
  /** damage and stun every zombie whose body is within r m of the hero (the boss takes the damage, no stun) */
  stomp: {
    name: t`震地`,
    atkType: 'siege',
    use: 'self',
    learnAt: [1, 3, 5],
    cd: [11, 10, 9],
    r: [5, 5.5, 6],
    dmg: [60, 95, 135],
    stun: [1.25, 1.5, 2],
    auto: { r: 5.5, n: 3 },
  },
  /** for dur s the hero takes `take` × damage, and awake zombies within r m go for the hero (taunt) */
  bulwark: {
    name: t`盾墙`,
    use: 'self',
    learnAt: [1, 3, 5],
    cd: [20, 18, 16],
    dur: [4, 4.5, 5],
    take: [0.7, 0.6, 0.5],
    r: 9,
    auto: { r: 9, n: 5, hurt: 0.5 },
  },
  /** finished buildings within r m of the living hero regain hps hp a second */
  mend: { name: t`修补光环`, use: 'passive', learnAt: [1, 3, 5], r: 12, hps: [3, 6, 9] },
  /** each melee hit of the hero also deals pct × its damage to the other zombies within r m of its target */
  cleave: { name: t`顺劈`, use: 'passive', atkType: 'normal', learnAt: [1, 3, 5], r: 2.2, pct: [0.35, 0.55, 0.75] },
  /** ultimate: the hero takes no damage for dur s, and awake zombies within r m go for the hero (taunt) */
  unbowed: {
    name: t`不屈`,
    use: 'self',
    ult: true,
    learnAt: [6, 10],
    cd: [80, 65],
    dur: [3.5, 5],
    r: 12,
    auto: { r: 12, n: 10, hurt: 0.3 },
  },
  /** stealth + speed boost; next melee blow breaks stealth for a guaranteed super-crit and shockwave slash */
  windwalk: {
    name: t`疾风步`,
    atkType: 'normal',
    use: 'self',
    learnAt: [1, 3, 5],
    cd: [14, 12, 10],
    dur: 5,
    spd: 1.5,
    mul: [1.9, 2.3, 2.7],
    r: 3.5,
    splash: 0.5,
    auto: { r: 10, n: 1 },
  },
  /** blink-slash up to `range` m toward target point, damaging zombies along the line and refunding cd per kill */
  dash: {
    name: t`烈刃突袭`,
    atkType: 'normal',
    use: 'point',
    learnAt: [1, 3, 5],
    cd: [12, 11, 10],
    range: 12,
    width: 2,
    dmg: [75, 115, 160],
    refund: 0.6,
    auto: { r: 11, n: 3 },
  },
  /** passive: adds `chance` to hero crit odds and `mul` to hero crit multiplier */
  critstrike: {
    name: t`致命一击`,
    use: 'passive',
    learnAt: [1, 3, 5],
    chance: [0.1, 0.16, 0.22],
    mul: [0.25, 0.5, 0.75],
  },
  /** passive aura: shortens attack interval within r m and gives the hero melee lifesteal */
  bloodlust: {
    name: t`狂热战意`,
    use: 'passive',
    learnAt: [1, 3, 5],
    r: 11,
    rate: [0.92, 0.86, 0.8],
    steal: [0.05, 0.08, 0.12],
  },
  /** ultimate: invulnerable whirlwind that shreds every zombie within r m every tick s and moves faster */
  bladestorm: {
    name: t`剑刃风暴`,
    atkType: 'chaos',
    use: 'self',
    ult: true,
    learnAt: [6, 10],
    cd: [70, 55],
    dur: [4, 5],
    r: 4.2,
    tick: 0.35,
    dmg: [38, 58],
    spd: 1.25,
    auto: { r: 5, n: 6, hurt: 0.35 },
  },
  /** point AoE ice blast: damages, freezes (stun) and chills (slow) every zombie within r m */
  frostnova: {
    name: t`霜冻新星`,
    atkType: 'magic',
    use: 'point',
    learnAt: [1, 3, 5],
    cd: [12, 11, 10],
    range: 16,
    r: [4, 4.75, 5.5],
    dmg: [75, 120, 175],
    stun: [1.25, 1.5, 1.75],
    slow: 4,
    auto: { r: 16, n: 3 },
  },
  /** summons allied frost Ghouls around the frost knight (up to `max` alive at once) for `dur` s. A Ghoul's blow chills
   *  its zombie `claw` s; dying or running out it bursts: `burst` magic damage and `burstSlow` s chill within `burstR`
   *  m. What they take from the knight: data/summon-growth.ts */
  raiseghoul: {
    name: t`召唤食尸鬼`,
    use: 'self',
    learnAt: [1, 3, 5],
    cd: [18, 16, 14],
    count: [2, 3, 4],
    max: 6,
    /** they climb out of the ground together, `ring` m round the knight: no acting for `rise` s */
    ring: 2.2,
    rise: 1,
    dur: 30,
    scale: [1, 1.3, 1.6],
    claw: 1.5,
    burstR: 2.5,
    burst: [30, 45, 60],
    burstSlow: 2,
    auto: { r: 14, n: 3, hurt: 0.65 },
  },
  /** passive: melee attacks have `chance` to deal bonus magic damage, freeze the target and chill nearby zombies */
  frostmourne: {
    name: t`霜誓符剑`,
    atkType: 'magic',
    use: 'passive',
    learnAt: [1, 3, 5],
    chance: [0.2, 0.3, 0.4],
    dmg: [22, 36, 54],
    dur: [1, 1.25, 1.5],
    slow: 3,
    r: 2.2,
  },
  /** passive aura: boosts movement speed and regenerates hp/s for allies (and Ghouls) within r m; Ghouls in it attack
   *  with `ghoulRate` × their seconds per blow */
  deathaura: {
    name: t`死亡光环`,
    use: 'passive',
    learnAt: [1, 3, 5],
    r: 13,
    spd: [1.1, 1.16, 1.22],
    hps: [4, 7, 11],
    ghoulRate: [0.87, 0.8, 0.74],
  },
  /** ultimate: summons a flying Frost Wyrm for `dur` s that unleashes freezing splash breath every `rate` s */
  frostwyrm: {
    name: t`召唤冰霜巨龙`,
    atkType: 'magic',
    use: 'self',
    ult: true,
    learnAt: [6, 10],
    cd: [75, 60],
    dur: [16, 22],
    dmg: [85, 140],
    r: 4.5,
    rate: 1.5,
    range: 12,
    leash: 24,
    /** s in which the dragon comes down from the sky, before it hunts */
    arrive: 1.2,
    stun: 1,
    slow: 4,
    auto: { r: 16, n: 8, hurt: 0.45 },
  },
} as const satisfies Record<string, SkillDef & Record<string, unknown>>;
export type SkillKey = keyof typeof SKILL;
/** Skill order: card, panel, event payloads (the index). */
export const SKILL_KEYS = Object.keys(SKILL) as SkillKey[];
/** Skills with a damage number a talent can amplify. */
export type DmgSkill =
  'pierce' | 'flare' | 'dawn' | 'stomp' | 'cleave' | 'dash' | 'bladestorm' | 'frostnova' | 'frostmourne' | 'frostwyrm';

export {
  BLADE_TALENTS,
  IRON_TALENTS,
  LICH_TALENTS,
  PERK_VAL,
  TALENTS,
  type TalentDef,
  type TalentPerk,
  type TalentTier,
} from './talents.ts';
