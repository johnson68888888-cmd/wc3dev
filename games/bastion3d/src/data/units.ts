// Soldier numbers: cost, hp, weapon, training time. Balance changes go here.

export interface UnitDef {
  key: string;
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
export const UDEF = {
  ranger: {
    key: 'ranger',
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
    key: 'sniper',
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
} as const satisfies Record<string, UnitDef>;
export type UnitKey = keyof typeof UDEF;
