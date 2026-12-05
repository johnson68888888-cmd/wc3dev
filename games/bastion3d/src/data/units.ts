// Soldier numbers: cost, hp, weapon, training time. Balance changes go here.
import { withKeys } from '@wc3dev/core';

export interface UnitDef {
  key: UnitKey;
  name: string;
  hk: string;
  gold: number;
  wood: number;
  pop: number;
  hp: number;
  range: number;
  dmg: number;
  rate: number;
  spd: number;
  bt: number;
  desc: string;
  tint: readonly [number, number, number];
  sc: number;
}
/** Trainable soldiers. rate = seconds per shot, bt = train time s. */
const TABLE = {
  ranger: {
    name: '游侠',
    hk: 'Z',
    gold: 40,
    wood: 0,
    pop: 1,
    hp: 120,
    range: 12,
    dmg: 10,
    rate: 0.9,
    spd: 3.6,
    bt: 6,
    desc: '射程 12，伤害 10，每 0.9 秒一箭。',
    tint: [1.1, 1.1, 1.1],
    sc: 1.15,
  },
  sniper: {
    name: '狙击手',
    hk: 'X',
    gold: 80,
    wood: 20,
    pop: 2,
    hp: 90,
    range: 20,
    dmg: 45,
    rate: 2.2,
    spd: 3.2,
    bt: 9,
    desc: '射程 20，伤害 45，每 2.2 秒一发。',
    tint: [1.1, 1.1, 1.1],
    sc: 1.18,
  },
} as const satisfies Record<string, Omit<UnitDef, 'key'>>;
export type UnitKey = keyof typeof TABLE;
export const UDEF = withKeys(TABLE);
/** Behaviour every soldier shares. */
export const SOLDIER = {
  /** body radius for wall collision, m */
  rad: 0.28,
  /** an infected body rises as a walker after this many s */
  riseT: 2.2,
  /** shots leave from this height, m; projectile speed m/s (sniper: flat arc, bigger tracer) */
  shotY: 1.35,
  arrow: { spd: 45 },
  sniperShot: { spd: 70, arc: 0.3, scale: 1.3 },
  /** formation spacing of a move order, m */
  formation: 1.3,
  /** re-path to the order goal after this many s of barely moving */
  stuckT: 1.5,
} as const;
