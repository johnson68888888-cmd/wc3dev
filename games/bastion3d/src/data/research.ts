// WC3 army & fortification tech upgrades (1-3 levels researched at Barracks and Command Centre).

import { t } from '../i18n/t.ts';
import type { DeputyStyle } from './ai.ts';
import type { BuildingKey, Cost } from './buildings.ts';

export interface TechDef {
  name: string;
  building: BuildingKey;
  icon: string;
  cost: readonly [Cost, Cost, Cost];
}

export const TECH_MAX = 3;

export const TECH_DEF = {
  weapon: {
    name: t`精钢武器`,
    building: 'barracks',
    icon: 'sword',
    cost: [
      { gold: 120, wood: 60 },
      { gold: 220, wood: 110 },
      { gold: 340, wood: 170 },
    ],
  },
  armor: {
    name: t`精炼重甲`,
    building: 'barracks',
    icon: 'armor',
    cost: [
      { gold: 120, wood: 60 },
      { gold: 220, wood: 110 },
      { gold: 340, wood: 170 },
    ],
  },
  fort: {
    name: t`石工城防`,
    building: 'cc',
    icon: 'swall',
    cost: [
      { gold: 100, wood: 80 },
      { gold: 200, wood: 140 },
      { gold: 320, wood: 200 },
    ],
  },
} as const satisfies Record<string, TechDef>;

export type TechKey = keyof typeof TECH_DEF;
export const TECH_KEYS = Object.keys(TECH_DEF) as TechKey[];

export type Branch = 0 | 1;
export const TECH_TIME = 10;
export const SPECIALTY = {
  weapon: [t`重击`, t`连射`],
  armor: [t`厚甲`, t`强健`],
  fort: [t`坚垒`, t`远望`],
} as const;
export const TECH_PLAN = {
  balanced: { weapon: 0, armor: 1, fort: 1 },
  army: { weapon: 1, armor: 0, fort: 1 },
  turtle: { weapon: 0, armor: 1, fort: 0 },
} as const satisfies Record<DeputyStyle, Record<TechKey, Branch>>;

/** Only the chosen side advances to its final bonus. Levels past the last fixed one are refinement. */
export const branchLevel = (level: number, pick: Branch | undefined, side: Branch): number =>
  level >= TECH_MAX && pick !== undefined && pick !== side ? TECH_MAX - 1 : Math.min(level, TECH_MAX);

/** Refinement: research without an end for both sides, one rule for every track. Level n multiplies the track by
 *  1 + gain × n ^ fade (each level adds less) and costs the track's base price × (1 + rise × n), up to `top` times it,
 *  so three full depots always cover the next level. */
export const REFINE = { gain: 0.12, fade: 0.6, rise: 0.5, top: 17, seconds: 30 } as const;
export const refineMul = (n: number): number => 1 + (n > 0 ? REFINE.gain * n ** REFINE.fade : 0);
export const refinePrice = (n: number): number => Math.min(REFINE.top, 1 + REFINE.rise * n);

/** Per-level bonuses (index = level 0..3). */
export const TECH_BONUS = {
  speed: 0.14,
  weaponDmg: [0, 0.18, 0.36, 0.55] as const,
  armorAdd: [0, 2, 4, 6] as const,
  armorHp: [0, 0.15, 0.3, 0.5] as const,
  fortHp: [0, 0.25, 0.5, 0.8] as const,
  fortRange: [0, 2, 4, 8] as const,
} as const;
