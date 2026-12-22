// Second siege wave. Distances are in metres, clocks in simulation seconds.

import { t } from '../i18n/t.ts';
import type { Sighting } from './recon.ts';

export const MORTAR = {
  min: 6,
  clearance: 6,
  fire: 1.2,
  shot: { ember: true, spd: 17, scale: 1.45, arc: 5, noise: 2, rock: true, splash: 2.5 },
} as const;
export const OUTPOST = {
  build: 12,
  aura: 14,
  ward: 0.85,
  window: 120,
  deaths: 30,
  limit: 6,
  period: 5,
  watch: 30,
  memory: 60,
} as const;
export const WITCH = {
  name: t`唤尸骨巫`,
  hp: 150,
  spd: 1.5,
  atk: 8,
  dmg: 0,
  bdmg: 0,
  range: 6,
  count: 3,
  limit: 30,
  price: 40,
  from: 7,
  max: 2,
} as const;
export const CREW = {
  name: t`燃烧迫击炮`,
  atkType: 'siege',
  armorType: 'medium',
  armor: 1,
  gold: 150,
  wood: 80,
  pop: 3,
  hp: 260,
  range: 22,
  sight: 22,
  dmg: 30,
  rate: 3.2,
  spd: 3,
  bt: 14,
  tint: [1, 1, 1],
  sc: 1,
  flee: 0.3,
} as const;

export type Sovereign = 'king' | 'father';
export interface TrialState {
  kills: Record<Sovereign, number>;
  waiting: { kind: Sovereign; wave: number }[];
  active?: { kind: Sovereign; remaining: number; paused: boolean };
  next: number;
}
interface SiegeState {
  trial?: TrialState;
  intel?: Sighting[];
  /** Destroyed Hell hive. Reserves the ruins for any boss still waiting for a crowd slot. */
  ruin?: number;
  /** Nest id to the stable zombie id of its last hatchling. Absent in older saves. */
  brood?: Record<number, number>;
  history: Record<number, { times: number[]; watch: number }>;
  meals: Record<number, number[]>;
  raised: number;
  raisedWave: number;
  bought: number;
  boughtWave: number;
}
export const freshSiege = (): SiegeState => ({
  history: {},
  meals: {},
  raised: 0,
  raisedWave: -1,
  bought: 0,
  boughtWave: -1,
});

export const SHIELD_GUARD = {
  name: t`盾卫`,
  atkType: 'normal',
  armorType: 'heavy',
  gold: 70,
  wood: 20,
  pop: 1,
  hp: 360,
  range: 1.5,
  sight: 12,
  dmg: 12,
  rate: 1.1,
  spd: 3.4,
  bt: 9,
  tint: [1, 1, 1],
  sc: 1.1,
  melee: true,
  taunt: 6,
  armor: 4,
} as const;
