// Building numbers: cost, hp, build time, economy, weapons, upgrade levels. Balance changes go here.
import { withKeys } from '@wc3dev/core';

export interface Cost {
  gold: number;
  wood: number;
}
export interface WeaponStats {
  range?: number;
  dmg?: number;
  rate?: number;
  splash?: number;
  multi?: number;
}
export interface BuildingDef extends Cost, WeaponStats {
  key: BuildingKey;
  name: string;
  /** hotkey shown on the build bar */
  hk?: string;
  /** footprint size in cells */
  w: number;
  hp: number;
  /** build time, seconds */
  bt: number;
  pop?: number;
  /** income per economy tick */
  ig?: number;
  iw?: number;
  /** territory radius in cells beyond the footprint */
  terr: number;
  /** model height, m */
  h: number;
  wall?: boolean;
  desc: string;
}
export interface LevelDef extends Cost, WeaponStats {
  hp: number;
  /** model key of this level */
  model: string;
}

const TABLE = {
  cc: {
    name: '指挥中心',
    w: 5,
    hp: 2500,
    gold: 0,
    wood: 0,
    bt: 0,
    pop: 10,
    ig: 10,
    iw: 5,
    terr: 16,
    h: 7,
    desc: '营地核心。被摧毁即失败。每 5 秒 +10 金 +5 木。',
  },
  house: {
    name: '民居',
    hk: '1',
    w: 3,
    hp: 350,
    gold: 0,
    wood: 40,
    bt: 7,
    pop: 6,
    ig: 4,
    terr: 6,
    h: 4,
    desc: '+6 人口，每 5 秒 +4 金。被攻破时涌出 4 只行尸。',
  },
  saw: {
    name: '伐木场',
    hk: '2',
    w: 3,
    hp: 400,
    gold: 40,
    wood: 20,
    bt: 8,
    terr: 6,
    h: 3.5,
    desc: '9 米内每 4 棵树每 5 秒 +1 木（最多 +8）。树不能被两个伐木场共用。',
  },
  wall: {
    name: '木栅栏',
    hk: '3',
    w: 1,
    hp: 250,
    gold: 0,
    wood: 4,
    bt: 1.2,
    wall: true,
    terr: 0,
    h: 2,
    desc: '可拖拽成排建造。僵尸会砸墙。',
  },
  swall: {
    name: '石墙',
    hk: '4',
    w: 1,
    hp: 900,
    gold: 8,
    wood: 6,
    bt: 2.5,
    wall: true,
    terr: 0,
    h: 2,
    desc: '更坚固的墙，可拖拽成排建造。',
  },
  tower: {
    name: '箭塔',
    hk: '5',
    w: 2,
    hp: 450,
    gold: 60,
    wood: 40,
    bt: 8,
    terr: 5,
    h: 6,
    range: 15,
    dmg: 14,
    rate: 0.75,
    desc: '射程 15，伤害 14，每 0.75 秒一箭。',
  },
  ballista: {
    name: '弩炮',
    hk: '6',
    w: 3,
    hp: 600,
    gold: 150,
    wood: 80,
    bt: 12,
    terr: 5,
    h: 3.5,
    range: 19,
    dmg: 32,
    rate: 2,
    splash: 2.6,
    desc: '射程 19，伤害 32，溅射 2.6 米，每 2 秒一发。',
  },
  barracks: {
    name: '兵营',
    hk: '7',
    w: 4,
    hp: 800,
    gold: 120,
    wood: 60,
    bt: 12,
    terr: 7,
    h: 5,
    desc: '训练游侠（Z）和狙击手（X）。',
  },
} as const satisfies Record<string, Omit<BuildingDef, 'key'>>;
export type BuildingKey = keyof typeof TABLE;
export const BDEF = withKeys(TABLE);
/** Build bar order; hotkey n builds BUILD_ORDER[n - 1]. */
export const BUILD_ORDER = [
  'house',
  'saw',
  'wall',
  'swall',
  'tower',
  'ballista',
  'barracks',
] as const satisfies readonly BuildingKey[];

/** Levels 2.. of each upgradable building; the cost is what that step costs. */
export const UPG: Partial<Record<BuildingKey, readonly LevelDef[]>> = {
  tower: [
    { gold: 70, wood: 40, hp: 650, range: 17, dmg: 20, rate: 0.62, model: 'tower2' },
    { gold: 120, wood: 60, hp: 850, range: 19, dmg: 26, rate: 0.5, multi: 2, model: 'tower3' },
  ],
  ballista: [{ gold: 160, wood: 80, hp: 900, range: 21, dmg: 50, rate: 1.8, splash: 3.3, model: 'ballista2' }],
};
/** Building rules: sites, sawmills, training, demolition, repair, fallen houses. */
export const BLD_RULES = {
  /** a construction site starts at this fraction of full hp */
  siteHp: 0.1,
  /** a sawmill claims up to sawTrees unclaimed trees within sawReach cells; wood per tick: trees / treesPerWood,
   * at most sawWood */
  sawReach: 9,
  sawTrees: 32,
  treesPerWood: 4,
  sawWood: 8,
  /** barracks training queue length */
  queue: 6,
  /** demolishing refunds this fraction of the invested cost */
  refund: 0.5,
  /** a full repair costs this fraction of the invested cost and takes max(repairMinT, build time) s; half speed for
   * repairHitT s after each hit */
  repairCost: 0.5,
  repairMinT: 5,
  repairHitT: 1.5,
  /** a destroyed house releases this many walkers */
  houseZombies: 4,
} as const satisfies Record<string, number>;
/** Tower arrows and ballista bolts: projectile, muzzle height / offset m, re-scan delay s while nothing is in range. */
export const SHOTS = {
  arrow: { spd: 40 },
  arrowY: 5.4,
  bolt: { spd: 30, scale: 2.4, arc: 1.2 },
  boltY: 2.1,
  boltOut: 1.3,
  idleScan: 0.15,
} as const;
/** Repair cost base for buildings with no build cost. */
export const REPAIR_BASE: Partial<Record<BuildingKey, Cost>> = { cc: { gold: 150, wood: 100 } };
/** Cost of upgrading one palisade segment to stone wall. */
export const WALL_UP: Cost = { gold: BDEF.swall.gold - BDEF.wall.gold, wood: BDEF.swall.wood - BDEF.wall.wood };
