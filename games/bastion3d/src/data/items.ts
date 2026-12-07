// Items the altar sells to the hero: equipment bonuses while carried, potions used up. Balance changes go here.
import { withKeys } from '@wc3dev/core';

/** Stat bonuses of a carried item (rate multiplies seconds per shot; crit, evade add odds); heal: a potion, used up
 *  when drunk. */
export interface ItemDef {
  key: ItemKey;
  name: string;
  gold: number;
  hp?: number;
  dmg?: number;
  range?: number;
  spd?: number;
  rate?: number;
  armor?: number;
  crit?: number;
  evade?: number;
  heal?: number;
}
const TABLE = {
  sword: { name: '精钢箭头', gold: 100, dmg: 8 },
  armor: { name: '锁子甲', gold: 120, hp: 150, armor: 3 },
  boots: { name: '疾风靴', gold: 80, spd: 0.9 },
  scope: { name: '鹰眼护符', gold: 110, range: 3 },
  gloves: { name: '迅捷手套', gold: 130, rate: 0.8 },
  blade: { name: '致命弩机', gold: 150, crit: 0.15 },
  cloak: { name: '幻影斗篷', gold: 140, evade: 0.15 },
  potion: { name: '治疗药水', gold: 40, heal: 250 },
} as const satisfies Record<string, Omit<ItemDef, 'key'>>;
export type ItemKey = keyof typeof TABLE;
export const IDEF: Readonly<Record<ItemKey, ItemDef>> = withKeys(TABLE);
/** Shop order on the altar's card. */
export const SHOP_ORDER = Object.keys(TABLE) as ItemKey[];
