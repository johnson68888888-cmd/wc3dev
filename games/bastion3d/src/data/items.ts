// Items the shop sells to the hero: plain white gear for each slot (orbs, lifesteal mask among them), healing potions
// and tactical scrolls.
import { withKeys } from '@wc3dev/core';
import { t } from '../i18n/t.ts';
import type { GearSlot } from './affixes.ts';

/** Use-cooldown groups: items of one group share a cooldown (hero.ts G.hero.itemCd). */
export const ITEM_CD_GROUPS = ['heal', 'haste', 'tp'] as const;
export type ItemCdGroup = (typeof ITEM_CD_GROUPS)[number];

/** Stat bonuses of a carried item (rate multiplies seconds per shot; crit, evade add odds); consumables carry heal,
 *  haste or tp and are used up when activated. stack: most per slot (absent: 1); cd: s before its group cools down. */
export interface ItemDef {
  key: ItemKey;
  name: string;
  gold: number;
  /** gear: the equipment slot it is worn in (bought as white gear, gear.ts shopGear); absent: a consumable */
  slot?: GearSlot;
  hp?: number;
  dmg?: number;
  range?: number;
  recovery?: number;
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
  sword: { name: t`精钢锋刃`, gold: 100, slot: 'weapon', dmg: 12 },
  armor: { name: t`锁子甲`, gold: 120, slot: 'armor', hp: 180, armor: 4 },
  boots: { name: t`疾风靴`, gold: 80, slot: 'legs', spd: 1.0 },
  scope: { name: t`鹰眼护符`, gold: 110, slot: 'trinket', range: 3 },
  gloves: { name: t`迅捷手套`, gold: 130, slot: 'offhand', rate: 0.78 },
  blade: { name: t`致命锋刃`, gold: 150, slot: 'weapon', crit: 0.18 },
  cloak: { name: t`幻影斗篷`, gold: 140, slot: 'armor', evade: 0.18 },
  potion: { name: t`治疗药水`, gold: 40, heal: 320, stack: 5, cd: 8, group: 'heal' },
  frostOrb: { name: t`冰霜之球`, gold: 160, slot: 'offhand', dmg: 12, frostR: 2.5, frostDur: 3 },
  vampMask: { name: t`死亡面罩`, gold: 170, slot: 'helm', dmg: 10, lifesteal: 0.2 },
  scrollHaste: { name: t`嗜血卷轴`, gold: 75, haste: 10, stack: 3, cd: 25, group: 'haste' },
  scrollTp: { name: t`回城卷轴`, gold: 60, tp: 12, tpHeal: 220, stack: 3, cd: 20, group: 'tp' },
} as const satisfies Record<string, Omit<ItemDef, 'key'>>;
export type ItemKey = keyof typeof TABLE;
export const IDEF: Readonly<Record<ItemKey, ItemDef>> = withKeys(TABLE);
export const MELEE_WEAPON = { iron: 'hammer', blademaster: 'longsword', lichking: 'greatsword' } as const;
export const MELEE_CHARM = { name: t`回春护符`, recovery: 9 } as const;
/** Shop gear's item level: one per this much gold of its price (at least 1). */
export const SHOP_LV_GOLD = 15;
/** The gear base a bought item of each slot is made on (its slot and look). */
export const SHOP_BASE = {
  weapon: 'crossbow',
  offhand: 'shield',
  helm: 'helm',
  armor: 'mail',
  legs: 'boots',
  trinket: 'amulet',
} as const satisfies Record<GearSlot, string>;
/** Order on the shop's card (12 items = 3 full rows of 4). */
export const SHOP_ORDER = Object.keys(TABLE) as ItemKey[];

/** True when a shop item is an active consumable (potion or scroll). */
export const isConsumable = (it: ItemDef): boolean => !!(it.heal || it.haste || it.tp);
