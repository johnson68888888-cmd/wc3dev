// Building numbers: cost, hp, build time, economy, weapons, upgrade levels. Balance changes go here.
import { withKeys } from '@wc3dev/core';
import type { AtkType } from './damage.ts';
import { HERO_KINDS, HEROES } from './hero.ts';
import type { UnitKey } from './units.ts';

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
  /** WC3 attack type of the weapon (armor: every building is BUILDING_ARMOR, data/damage.ts) */
  atkType?: AtkType;
}
export interface BuildingDef extends Cost, WeaponStats {
  key: BuildingKey;
  /** BuildingKeys that must stand finished to build this (tech.ts; strings: BuildingKey derives from TABLE) */
  requires?: readonly string[];
  name: string;
  /** vision radius, m (vision.ts; × night factor like range) */
  sight: number;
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
  /** units it trains; the nth `train` key trains trains[n] */
  trains?: readonly UnitKey[];
  /** sells items (data/items.ts) to a hero nearby */
  shop?: boolean;
  /** radius, m (× night factor like range), within which it reveals cloaked zombies (detect.ts) */
  detect?: number;
  /** soldiers it can hold (garrison.ts, GARRISON) */
  garrison?: number;
  /** rule text beyond the numbers (hud/describe.ts adds those) */
  note?: string;
}
export interface LevelDef extends Cost, WeaponStats {
  /** finished buildings that must stand to upgrade to this level */
  requires?: readonly string[];
  hp: number;
  /** model key of this level */
  model: string;
}

const TABLE = {
  cc: {
    name: '指挥中心',
    sight: 18,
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
    garrison: 4,
    detect: 8,
    note: '营地核心。被摧毁即失败。',
  },
  house: {
    name: '民居',
    sight: 10,
    w: 3,
    hp: 350,
    gold: 0,
    wood: 40,
    bt: 7,
    pop: 6,
    ig: 4,
    terr: 6,
    h: 4,
  },
  saw: {
    name: '伐木场',
    sight: 10,
    w: 3,
    hp: 400,
    gold: 40,
    wood: 20,
    bt: 8,
    terr: 6,
    h: 3.5,
    note: '树不能被两个伐木场共用，拆掉后空出的树归附近的伐木场。',
  },
  wall: {
    name: '木栅栏',
    sight: 6,
    w: 1,
    hp: 250,
    gold: 0,
    wood: 4,
    bt: 1.2,
    wall: true,
    terr: 0,
    h: 2,
    note: '可拖拽成排建造。僵尸会砸墙。',
  },
  swall: {
    name: '石墙',
    sight: 6,
    w: 1,
    hp: 900,
    gold: 8,
    wood: 6,
    bt: 2.5,
    wall: true,
    terr: 0,
    h: 2,
    note: '更坚固的墙，可拖拽成排建造。',
  },
  tower: {
    name: '箭塔',
    sight: 20,
    w: 2,
    hp: 450,
    gold: 60,
    wood: 40,
    bt: 8,
    terr: 5,
    h: 6,
    range: 15,
    dmg: 14,
    atkType: 'pierce',
    rate: 0.75,
    garrison: 2,
    detect: 10,
  },
  ballista: {
    name: '弩炮',
    sight: 22,
    w: 3,
    hp: 600,
    gold: 150,
    wood: 80,
    bt: 12,
    terr: 5,
    h: 3.5,
    requires: ['barracks'],
    range: 19,
    dmg: 32,
    atkType: 'siege',
    rate: 2,
    splash: 2.6,
  },
  barracks: {
    name: '兵营',
    sight: 12,
    w: 4,
    hp: 800,
    gold: 120,
    wood: 60,
    bt: 12,
    terr: 7,
    h: 5,
    trains: ['ranger', 'sniper'],
  },
  altar: {
    name: '英雄祭坛',
    sight: 12,
    w: 3,
    hp: 700,
    gold: 150,
    wood: 80,
    bt: 12,
    terr: 6,
    h: 4,
    trains: HERO_KINDS.map((k) => HEROES[k].unit),
    note: '召唤唯一的英雄，阵亡后可在此复活（保留等级和物品）。',
  },
  shop: {
    name: '商店',
    sight: 12,
    w: 3,
    hp: 600,
    gold: 100,
    wood: 60,
    bt: 10,
    terr: 6,
    h: 4,
    shop: true,
    note: '英雄在附近时可购买和出售物品。',
  },
} as const satisfies Record<string, Omit<BuildingDef, 'key'>>;
export type BuildingKey = keyof typeof TABLE;
export const BDEF = withKeys(TABLE);
/** Build bar order; the nth `build` key builds BUILD_ORDER[n]. */
export const BUILD_ORDER = [
  'house',
  'saw',
  'wall',
  'swall',
  'tower',
  'ballista',
  'barracks',
  'altar',
  'shop',
] as const satisfies readonly BuildingKey[];

/** Levels 2.. of each upgradable building; the cost is what that step costs. */
export const UPG: Partial<Record<BuildingKey, readonly LevelDef[]>> = {
  tower: [
    { gold: 70, wood: 40, hp: 650, range: 17, dmg: 20, rate: 0.62, model: 'tower2' },
    { gold: 120, wood: 60, requires: ['barracks'], hp: 850, range: 19, dmg: 26, rate: 0.5, multi: 2, model: 'tower3' },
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
  /** training queue length */
  queue: 6,
  /** demolishing refunds this fraction of the invested cost */
  refund: 0.5,
  /** demolishing a site still under construction (cancel) refunds this fraction */
  cancelRefund: 1,
  /** a full repair costs this fraction of the invested cost and takes max(repairMinT, build time) s; slower for
   * repairHitT s after each hit (speed × repairHitSpeed) */
  repairCost: 0.5,
  /** a building missing less than this fraction of its hp needs no repair */
  repairMin: 0.01,
  repairMinT: 5,
  repairHitT: 1.5,
  repairHitSpeed: 0.5,
  /** no building goes where a living zombie stands within zombieClear m of its footprint */
  zombieClear: 0.3,
  /** a destroyed house releases this many walkers, scattered over a houseSpread m square */
  houseZombies: 4,
  houseSpread: 2.4,
  /** a trained soldier steps out doorOut m in front of the barracks and, without a rally point, walks to a spot
   * rallyAhead..rallyAhead + rallyDepth m in front, within ± rallySpread / 2 m sideways */
  doorOut: 0.8,
  rallyAhead: 2.5,
  rallyDepth: 1.5,
  rallySpread: 3,
} as const satisfies Record<string, number>;
/** Tower arrows and ballista bolts: projectile, muzzle height / offset m, re-scan delay s while nothing is in range.
 *  A tower's second arrow (level 3) leaves `arrow2` m off the first along x and -z. */
export const SHOTS = {
  arrow: { spd: 40 },
  arrowY: 5.4,
  arrow2: 0.3,
  bolt: { spd: 30, scale: 2.4, arc: 1.2 },
  boltY: 2.1,
  boltOut: 1.3,
  idleScan: 0.15,
} as const;
/** Garrison (garrison.ts): soldiers ordered into a building with `garrison` slots leave the map, strengthen it and
 *  shoot from it; they come out on unload or when it falls. */
export const GARRISON = {
  /** a soldier walking in enters once within reach m of the footprint's edge */
  reach: 1.5,
  /** per soldier inside: the building's weapon range + range m and damage + dmg; damage it takes − armor share */
  range: 1,
  dmg: 3,
  armor: 0.1,
  /** a soldier inside shoots its own weapon with range + shotRange m, from shotY m up */
  shotRange: 3,
  shotY: 5,
  /** soldiers coming out stand out m in front of the footprint, spread m apart */
  out: 0.8,
  spread: 0.9,
} as const satisfies Record<string, number>;
/** Repair cost base for buildings with no build cost. */
export const REPAIR_BASE: Partial<Record<BuildingKey, Cost>> = { cc: { gold: 150, wood: 100 } };
/** Cost of upgrading one palisade segment to stone wall. */
export const WALL_UP: Cost = { gold: BDEF.swall.gold - BDEF.wall.gold, wood: BDEF.swall.wood - BDEF.wall.wood };
