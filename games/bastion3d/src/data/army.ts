// Commander and squad tuning. Side numbers follow DIRS4. The last squad is the mobile reserve.

import type { DeputyStyle } from './ai.ts';
import type { BoonKey } from './boons.ts';

export const PHASE = { grow: 0, recall: 1, defend: 2, dawn: 3 } as const;
export const PHASE_NAMES = ['白天发展', '入夜前回防', '防守', '黎明清场'] as const;
export const ARMY = {
  think: 0.5,
  command: 2,
  sortie: 4,
  full: 2,
  detour: 1.15,
  margin: 2,
  wound: 0.35,
  behind: 2,
  meet: 3,
  breach: 7,
  warning: 30,
  nestPower: 1600,
  garrison: 2,
  line: 4,
  tech: ['fort', 'weapon', 'armor'],
  population: { balanced: 64, army: 80, turtle: 48 },
  /** soldiers on hand below floor + floorPerWave × wave: recruiting may also spend the city's share */
  /** seconds our fire may need for the next wave's health before arming outranks growth (ai/forecast.ts) */
  forecast: 100,
  floor: 6,
  floorPerWave: 2,
  barracks: 2,
  /** wood per income tick below which, or a gold surplus over an empty woodpile, sawmills are added up to `saws` */
  wood: 16,
  saws: 4,
  houses: 10,
  towers: 16,
  artillery: 6,
  surplus: { gold: 600, wood: 240 },
  average: 0.5,
  peak: 1,
  searchLeft: 6,
  lane: 10,
  searchDetour: 1.65,
} as const;

// Campaign-wide bonuses supplement the individual hero's preferences.
export const CAMPAIGN_BOON: Partial<Record<BoonKey, number>> = {
  xpRush: 10,
  multiTower: 12,
  towerBolt: 11,
  goldBounty: 8,
  fortress: 6,
};

// Rows by situation. Keep the daytime recruitment share during attacks so replacements can still train.
type Split = readonly [number, number];
export const QUOTAS = {
  balanced: [
    [0.22, 0.12],
    [0.16, 0.08],
    [0.22, 0.1],
    [0.18, 0.1],
  ],
  army: [
    [0.35, 0.12],
    [0.26, 0.1],
    [0.35, 0.1],
    [0.3, 0.1],
  ],
  turtle: [
    [0.15, 0.1],
    [0.12, 0.08],
    [0.15, 0.08],
    [0.14, 0.1],
  ],
} as const satisfies Record<DeputyStyle, readonly [Split, Split, Split, Split]>;
