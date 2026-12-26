// Consumables the shop sells to the hero: healing potions and tactical scrolls.
import { withKeys } from '@wc3dev/core';
import { t } from '../i18n/t.ts';

/** Use-cooldown groups: items of one group share a cooldown (hero.ts G.hero.itemCd). */
export const ITEM_CD_GROUPS = ['heal', 'haste', 'tp'] as const;
export type ItemCdGroup = (typeof ITEM_CD_GROUPS)[number];

/** A consumable: it carries heal, haste or tp and is used up when activated. stack: most per slot (absent: 1);
 *  cd: s before its group cools down. */
export interface ItemDef {
  key: ItemKey;
  name: string;
  gold: number;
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
  potion: { name: t`治疗药水`, gold: 40, heal: 320, stack: 5, cd: 8, group: 'heal' },
  scrollHaste: { name: t`嗜血卷轴`, gold: 75, haste: 10, stack: 3, cd: 25, group: 'haste' },
  scrollTp: { name: t`回城卷轴`, gold: 60, tp: 12, tpHeal: 220, stack: 3, cd: 20, group: 'tp' },
} as const satisfies Record<string, Omit<ItemDef, 'key'>>;
export type ItemKey = keyof typeof TABLE;
export const IDEF: Readonly<Record<ItemKey, ItemDef>> = withKeys(TABLE);
export const MELEE_WEAPON = { iron: 'hammer', blademaster: 'longsword', lichking: 'greatsword' } as const;
/** Order on the shop's card . */
export const SHOP_ORDER = Object.keys(TABLE) as ItemKey[];
