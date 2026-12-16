// Hero brain tuning and preferences. Styles are the city deputy's.
import type { BoonKey } from './boons.ts';
import type { HeroKind } from './hero.ts';
import type { SkillKey } from './skills.ts';

export const HERO_AI = {
  think: 0.5,
  retreat: 0.35,
  resume: 0.8,
  surroundR: 3,
  surroundCount: 6,
  drink: 0.65,
  bottles: 2,
  /**
   * Back at the gate at most this many s into the wave (it needs longer to walk in), over `detour` × the straight
   * way; a camp takes `fight` s to clear.
   */
  late: 5,
  detour: 1.1,
  fight: 10,
  post: 9,
  arrived: 3,
  threatR: 45,
  gunDps: 40,
  maxRatio: 1.35,
  distance: 100,
  lootR: 18,
  aimCell: 5,
  towerFront: 6,
  /** Each action can run once alongside a single movement order. */
  priority: {
    summon: 10,
    learn: 9,
    talent: 8,
    gear: 7,
    purify: 6.5,
    potions: 6,
    cast: 5,
    move: 4,
    loot: 3,
    farm: 2,
    home: 0.1,
  },
  farmWeights: [
    { in: 0, curve: 'inverse', w: 0.65 },
    { in: 1, curve: 'inverse', w: 0.75 },
  ],
} as const;

export const SUMMON_STYLE = {
  balanced: 'watcher',
  turtle: 'iron',
  army: 'blademaster',
} as const satisfies Record<string, HeroKind>;

type Style = keyof typeof SUMMON_STYLE;
export const BOON_SCORE = {
  towerBolt: { balanced: 6, turtle: 11, army: 3 },
  frostArrows: { balanced: 9, turtle: 9, army: 8 },
  vampArmy: { balanced: 8, turtle: 4, army: 12 },
  goldBounty: { balanced: 5, turtle: 7, army: 6 },
  siegeBlast: { balanced: 1, turtle: 6, army: 4 },
  heroPower: { balanced: 12, turtle: 5, army: 9 },
  reinforce: { balanced: 7, turtle: 2, army: 10 },
  corpsePop: { balanced: 3, turtle: 8, army: 5 },
  fortress: { balanced: 4, turtle: 12, army: 1 },
  critFeast: { balanced: 10, turtle: 1, army: 11 },
  multiTower: { balanced: 2, turtle: 10, army: 2 },
  xpRush: { balanced: 11, turtle: 3, army: 7 },
} as const satisfies Record<BoonKey, Record<Style, number>>;

export const HERO_PLAN = {
  watcher: { skills: ['pierce', 'flare', 'instinct', 'aura'], talents: [1, 0, 1, 0] },
  iron: { skills: ['stomp', 'cleave', 'mend', 'bulwark'], talents: [1, 1, 1, 1] },
  blademaster: { skills: ['dash', 'windwalk', 'critstrike', 'bloodlust'], talents: [1, 0, 1, 1] },
  lichking: { skills: ['raiseghoul', 'frostnova', 'frostmourne', 'deathaura'], talents: [0, 0, 1, 1] },
} as const satisfies Record<HeroKind, { skills: readonly SkillKey[]; talents: readonly (0 | 1)[] }>;
