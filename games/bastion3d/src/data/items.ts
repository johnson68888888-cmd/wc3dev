// Items the shop sells to the hero: equipment bonuses while carried, potions used up. Balance changes go here.
import { withKeys } from '@wc3dev/core';

/** Use-cooldown groups: items of one group share a cooldown (hero.ts G.hero.itemCd). */
export const ITEM_CD_GROUPS = ['heal'] as const;
export type ItemCdGroup = (typeof ITEM_CD_GROUPS)[number];

/** Stat bonuses of a carried item (rate multiplies seconds per shot; crit, evade add odds); heal: a potion, used up
 *  when drunk. stack: most per slot (absent: 1); cd: s before its group can be used again. */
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
  stack?: number;
  cd?: number;
  group?: ItemCdGroup;
}
const TABLE = {
  sword: { name: '精钢箭头', gold: 100, dmg: 8 },
  armor: { name: '锁子甲', gold: 120, hp: 150, armor: 3 },
  boots: { name: '疾风靴', gold: 80, spd: 0.9 },
  scope: { name: '鹰眼护符', gold: 110, range: 3 },
  gloves: { name: '迅捷手套', gold: 130, rate: 0.8 },
  blade: { name: '致命弩机', gold: 150, crit: 0.15 },
  cloak: { name: '幻影斗篷', gold: 140, evade: 0.15 },
  potion: { name: '治疗药水', gold: 40, heal: 250, stack: 5, cd: 10, group: 'heal' },
} as const satisfies Record<string, Omit<ItemDef, 'key'>>;
export type ItemKey = keyof typeof TABLE;
export const IDEF: Readonly<Record<ItemKey, ItemDef>> = withKeys(TABLE);
/** Order on the shop's card. */
export const SHOP_ORDER = Object.keys(TABLE) as ItemKey[];
