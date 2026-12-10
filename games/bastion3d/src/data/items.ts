// Items the shop sells to the hero: WC3 passive gear, orbs, lifesteal mask, healing potions and tactical scrolls.
import { withKeys } from '@wc3dev/core';

/** Use-cooldown groups: items of one group share a cooldown (hero.ts G.hero.itemCd). */
export const ITEM_CD_GROUPS = ['heal', 'haste', 'tp'] as const;
export type ItemCdGroup = (typeof ITEM_CD_GROUPS)[number];

/** Stat bonuses of a carried item (rate multiplies seconds per shot; crit, evade add odds); consumables carry heal,
 *  haste or tp and are used up when activated. stack: most per slot (absent: 1); cd: s before its group cools down. */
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
  /** passive orb of frost: slows zombies within frostR m for frostDur s on hero hit */
  frostR?: number;
  frostDur?: number;
  /** passive mask of death: hero attacks heal this share of damage dealt */
  lifesteal?: number;
  heal?: number;
  /** scroll of haste: grants army-wide bloodlust haste for this many s */
  haste?: number;
  /** scroll of town portal: teleports hero and allies within tp m back to the command centre and heals tpHeal */
  tp?: number;
  tpHeal?: number;
  stack?: number;
  cd?: number;
  group?: ItemCdGroup;
}

/** Army-wide buff multipliers (scroll of haste, field runes). */
export const ARMY_BUFF = {
  hasteRate: 0.72,
  hasteSpd: 1.25,
  dmg2xMul: 2,
} as const;

const TABLE = {
  sword: { name: '精钢箭头', gold: 100, dmg: 12 },
  armor: { name: '锁子甲', gold: 120, hp: 180, armor: 4 },
  boots: { name: '疾风靴', gold: 80, spd: 1.0 },
  scope: { name: '鹰眼护符', gold: 110, range: 3 },
  gloves: { name: '迅捷手套', gold: 130, rate: 0.78 },
  blade: { name: '致命弩机', gold: 150, crit: 0.18 },
  cloak: { name: '幻影斗篷', gold: 140, evade: 0.18 },
  potion: { name: '治疗药水', gold: 40, heal: 320, stack: 5, cd: 8, group: 'heal' },
  frostOrb: { name: '冰霜之球', gold: 160, dmg: 12, frostR: 2.5, frostDur: 3 },
  vampMask: { name: '死亡面罩', gold: 170, dmg: 10, lifesteal: 0.2 },
  scrollHaste: { name: '嗜血卷轴', gold: 75, haste: 10, stack: 3, cd: 25, group: 'haste' },
  scrollTp: { name: '回城卷轴', gold: 60, tp: 12, tpHeal: 220, stack: 3, cd: 20, group: 'tp' },
} as const satisfies Record<string, Omit<ItemDef, 'key'>>;
export type ItemKey = keyof typeof TABLE;
export const IDEF: Readonly<Record<ItemKey, ItemDef>> = withKeys(TABLE);
/** Order on the shop's card (12 items = 3 full rows of 4). */
export const SHOP_ORDER = Object.keys(TABLE) as ItemKey[];

/** True when a shop item is an active consumable (potion or scroll). */
export const isConsumable = (it: ItemDef): boolean => !!(it.heal || it.haste || it.tp);
