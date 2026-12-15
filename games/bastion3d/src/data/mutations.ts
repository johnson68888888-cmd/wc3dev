// The full horde's kill income and spawning pool research. The same factors drive combat, status tips and news.
import { RAM } from './ram.ts';

export const FEED = { perPop: 6, house: 30 } as const;

const status = { kind: 'buff', on: 'mutation', from: '尸潮孵化池' } as const;
const reduction = (factor: number): string => `−${Math.round((1 - factor) * 100)}%`;

export const MUTATIONS = {
  hide: {
    ...status,
    name: '硬皮',
    icon: 'bulwark',
    essence: 140,
    time: 60,
    factor: 0.8,
    get tip() {
      return `受到的穿刺伤害${reduction(this.factor)}`;
    },
  },
  siege: {
    ...status,
    name: '撞城',
    icon: 'stomp',
    essence: 160,
    time: 60,
    factor: 1.2,
    ramShare: 0.12,
    ramCost: 32,
    get tip() {
      return `对建筑伤害+${Math.round((this.factor - 1) * 100)}%，尸巢增派${RAM.name}`;
    },
  },
  fireproof: {
    ...status,
    name: '耐火',
    icon: 'stat:flame',
    essence: 120,
    time: 60,
    factor: 0.6,
    get tip() {
      return `受到的火焰和燃烧伤害${reduction(this.factor)}`;
    },
  },
  infection: {
    ...status,
    name: '感染',
    icon: 'raiseghoul',
    essence: 120,
    time: 60,
    factor: 2,
    get tip() {
      return `杀兵、破民居所得尸能×${this.factor}`;
    },
  },
} as const;

export type MutationKey = keyof typeof MUTATIONS;
export const MUTATION_KEYS = Object.keys(MUTATIONS) as MutationKey[];
