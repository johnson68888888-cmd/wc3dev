// Building numbers: cost, hp, build time, economy, weapons (upgrade levels: upgrades.ts). Balance changes go here.
import { withKeys } from '@wc3dev/core';
import type { AtkType } from './damage.ts';
import { HERO_KINDS, HEROES } from './hero.ts';
import { OIL } from './oil.ts';
import type { UnitKey } from './units.ts';

export type Cost = { gold: number; wood: number };
export interface WeaponStats {
  range?: number;
  minRange?: number;
  dmg?: number;
  rate?: number;
  splash?: number;
  multi?: number;
  atkType?: AtkType;
}
export interface BuildingDef extends Cost, WeaponStats {
  key: BuildingKey;
  requires?: readonly string[];
  name: string;
  sight: number;
  w: number;
  hp: number;
  bt: number;
  pop?: number;
  ig?: number;
  iw?: number;
  terr: number;
  h: number;
  wall?: boolean;
  trains?: readonly UnitKey[];
  shop?: boolean;
  flammable?: number;
  light?: boolean;
  garrison?: number;
  water?: boolean;
  note?: string;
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
    terr: 22,
    h: 7,
    garrison: 4,
    light: true,
    note: '营地核心。被摧毁即失败。',
  },
  house: {
    name: '民居',
    flammable: 1,
    sight: 10,
    w: 3,
    hp: 350,
    gold: 0,
    wood: 40,
    bt: 7,
    pop: 6,
    ig: 4,
    terr: 10,
    h: 4,
  },
  saw: {
    name: '伐木场',
    flammable: 1,
    sight: 10,
    w: 3,
    hp: 400,
    gold: 40,
    wood: 20,
    bt: 8,
    terr: 10,
    h: 3.5,
    note: '可升至 3 级扩大采伐半径并大幅提速；树不能被两个伐木场共用，拆掉后空出的树归附近的伐木场。',
  },
  dock: {
    name: '渔港码头',
    flammable: 0.4,
    sight: 20,
    w: 3,
    hp: 550,
    gold: 60,
    wood: 50,
    bt: 8,
    pop: 4,
    ig: 14,
    iw: 4,
    terr: 12,
    h: 4.2,
    water: true,
    light: true,
    note: '需建在海岸或湖畔（距水域 3 米内）。高产金木与人口，升至 3 级要塞海港解锁岸防重炮。',
  },
  wall: {
    name: '木栅栏',
    flammable: 0.2,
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
    flammable: 0.5,
    sight: 20,
    w: 2,
    hp: 450,
    gold: 60,
    wood: 40,
    bt: 8,
    terr: 11,
    h: 6,
    range: 15,
    dmg: 14,
    atkType: 'pierce',
    rate: 0.75,
    garrison: 2,
    light: true,
  },
  ballista: {
    name: '弩炮',
    flammable: 0.5,
    sight: 22,
    w: 3,
    hp: 600,
    gold: 150,
    wood: 80,
    bt: 12,
    terr: 11,
    h: 3.5,
    requires: ['barracks'],
    range: 19,
    dmg: 32,
    atkType: 'siege',
    rate: 2,
    splash: 2.6,
  },
  catapult: {
    name: '投石机',
    flammable: 0.6,
    sight: 28,
    w: 3,
    hp: 500,
    gold: 140,
    wood: 120,
    bt: 14,
    terr: 11,
    h: 4,
    requires: ['barracks'],
    range: 27,
    minRange: 8,
    dmg: 45,
    atkType: 'siege',
    rate: 3.5,
    splash: 4.5,
  },
  lookout: {
    name: '瞭望塔',
    flammable: 0.8,
    sight: 32,
    w: 2,
    hp: 280,
    gold: 0,
    wood: 35,
    bt: 6,
    terr: 14,
    h: 7,
    garrison: 2,
    note: '没有武器，视野很远；驻守的士兵从塔上射击。',
  },
  well: {
    name: '水井',
    sight: 10,
    w: 2,
    hp: 500,
    gold: 40,
    wood: 20,
    bt: 8,
    terr: 7,
    h: 2.4,
    note: '自动扑灭周围的地火和着火的树，并给附近的建筑降温，防止起火。',
  },
  oil: {
    name: '火油桶',
    flammable: 1,
    sight: 4,
    w: 1,
    hp: 60,
    gold: 15,
    wood: 10,
    bt: 2,
    terr: 0,
    h: 1.1,
    note: `着火 ${OIL.fuse} 秒后爆炸：${OIL.r} 米内的僵尸受到 ${OIL.dmg} 点伤害并着火（不伤友军）；点燃周围的地面、树和建筑，附近的火油桶连环爆炸。`,
  },
  barracks: {
    name: '兵营',
    flammable: 0.8,
    sight: 12,
    w: 4,
    hp: 800,
    gold: 120,
    wood: 60,
    bt: 12,
    terr: 12,
    h: 5,
    trains: ['ranger', 'sniper', 'guardsman', 'firebearer'],
  },
  altar: {
    name: '英雄祭坛',
    flammable: 0.3,
    sight: 12,
    w: 3,
    hp: 700,
    gold: 100,
    wood: 40,
    bt: 6,
    terr: 11,
    h: 4,
    trains: HERO_KINDS.map((k) => HEROES[k].unit),
    light: true,
    note: '召唤唯一的英雄，阵亡后可在此复活（保留等级和物品）。',
  },
  shop: {
    name: '商店',
    flammable: 0.6,
    sight: 12,
    w: 3,
    hp: 600,
    gold: 100,
    wood: 60,
    bt: 10,
    terr: 10,
    h: 4,
    shop: true,
    note: '英雄在附近时可购买和出售物品。',
  },
  brazier: {
    name: '火盆',
    sight: 20,
    w: 1,
    hp: 120,
    gold: 10,
    wood: 10,
    bt: 3,
    terr: 7,
    h: 1.6,
    light: true,
    note: '火光照亮四周：20 米视野夜里不缩小，提供温暖与夜间瞄准照明。',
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
  'brazier',
  'catapult',
  'lookout',
  'well',
  'oil',
  'dock',
] as const satisfies readonly BuildingKey[];
