// The full horde's kill income and spawning pool research. The same factors drive combat, status tips and news.

import { t } from '../i18n/t.ts';
import { SPECIAL_STATS } from './foe-stats.ts';

export const MUTATION_CAP = { nightmare: 4, hell: 5 } as const;
export const FEED = { perPop: 6, house: 30 } as const;

const status = { kind: 'buff', on: 'mutation', from: t`尸潮孵化池` } as const;
const cut = (factor: number): string => `${Math.round((1 - factor) * 100)}%`;
const reduction = (factor: number): string => `−${cut(factor)}`;

export const MUTATIONS = {
  hide: {
    ...status,
    name: t`硬皮`,
    icon: 'bulwark',
    essence: 140,
    time: 60,
    factor: 0.8,
    get tip() {
      return t`受到的穿刺伤害${reduction(this.factor)}`;
    },
  },
  siege: {
    ...status,
    name: t`撞城`,
    icon: 'stomp',
    essence: 160,
    time: 60,
    factor: 1.2,
    ramShare: 0.12,
    ramCost: 32,
    get tip() {
      return t`对建筑伤害+${Math.round((this.factor - 1) * 100)}%，尸巢增派${SPECIAL_STATS.ram.name}`;
    },
  },
  fireproof: {
    ...status,
    name: t`耐火`,
    icon: 'stat:flame',
    essence: 120,
    time: 60,
    factor: 0.6,
    get tip() {
      return t`受到的火焰和燃烧伤害${reduction(this.factor)}`;
    },
  },
  infection: {
    ...status,
    name: t`感染`,
    icon: 'raiseghoul',
    essence: 120,
    time: 60,
    factor: 2,
    get tip() {
      return t`杀兵、破民居所得腐肉×${this.factor}`;
    },
  },
  coldbone: {
    ...status,
    name: t`寒骨`,
    icon: 'frostwyrm',
    essence: 140,
    time: 60,
    factor: 0.75,
    chill: 0.5,
    get tip() {
      return t`魔法伤害降低${cut(this.factor)}，减速、冰冻时间减半`;
    },
  },
  rotblood: {
    ...status,
    name: t`腐血`,
    icon: 'deathaura',
    essence: 140,
    time: 60,
    factor: 0.8,
    get tip() {
      return t`普通攻击伤害降低${cut(this.factor)}`;
    },
  },
  giantnest: {
    ...status,
    name: t`巨巢`,
    icon: 'status:ward',
    essence: 200,
    time: 60,
    factor: 1.5,
    shots: 2,
    get tip() {
      return t`尸巢产能和腐土蔓延速度提高${Math.round((this.factor - 1) * 100)}%，骨刺塔双发`;
    },
  },
  hatch: {
    ...status,
    name: t`精英孵化`,
    icon: 'unbowed',
    essence: 180,
    time: 60,
    cost: 120,
    get tip() {
      return t`每座尸巢可花${this.cost}腐肉孵化一只蜘蛛首领或剥日祭司`;
    },
  },
} as const;

export type MutationKey = keyof typeof MUTATIONS;
export const MUTATION_KEYS = Object.keys(MUTATIONS) as MutationKey[];
