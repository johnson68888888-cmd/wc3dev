// The hero's shopping near a shop (data/items.ts): buying (shop gear into its own slot, consumables onto the bar),
// selling and purifying cursed gear. No DOM.
import { type Building, nearBuilding } from '../buildings/buildings.ts';
import { GEAR_SLOTS } from '../data/affixes.ts';
import { BAG0, HERO, POT0 } from '../data/hero.ts';
import { IDEF, type ItemDef, type ItemKey } from '../data/items.ts';
import { purify, purifyGold } from '../gear/curses.ts';
import { gearSell, shopGear } from '../gear/gear.ts';
import { shopDef } from '../gear/pools.ts';
import { IN, runGain } from '../meta/run-stats.ts';
import { E, EV } from '../sim/events.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { why } from '../sim/reason.ts';
import type { Soldier } from '../units/units.ts';
import { heroRefresh, heroUnit, ITEM_KEYS, itemAt, stackOf, takeOne } from './hero.ts';

/** A shop the hero stands near: within shopR m of its footprint. */
const nearShop = (s: Soldier): Building | undefined => nearBuilding(s.x, s.z, HERO.shopR, (b) => b.def.shop === true);

/** Why the hero can't trade now, or ''. */
function tradeCheck(): string {
  const s = heroUnit();
  if (!s) return why('noHero');
  return nearShop(s) ? '' : why('nearShop');
}

/** The slot buying k fills (-1: none): shop gear its own equipment slot when empty, else a free backpack slot; a
 *  consumable a stack of k with room on the consumable bar, else a free bar slot. */
function buySlot(k: ItemKey): number {
  const { items, counts } = G.hero;
  const slot = shopDef(k).slot;
  if (slot) {
    const own = GEAR_SLOTS.indexOf(slot);
    return items[own] === null ? own : firstFree(BAG0, POT0);
  }
  for (let s = POT0; s < items.length; s++) if (items[s] === k && counts[s] < stackOf(k)) return s;
  return firstFree(POT0, items.length);
}
function firstFree(from: number, to: number): number {
  for (let s = from; s < to; s++) if (G.hero.items[s] === null) return s;
  return -1;
}

/** Why the hero can't buy item `key` now, or ''. */
export function buyCheck(key: string): string {
  const it: ItemDef | undefined = IDEF[key as ItemKey];
  if (!it) return why('noItem');
  const block = tradeCheck();
  if (block) return block;
  if (buySlot(it.key) < 0) return why('bagFull');
  return wallet(HUMAN).gold < it.gold ? why('noGold') : '';
}

export function buyApply(key: ItemKey): void {
  wallet(HUMAN).gold -= IDEF[key].gold;
  const slot = buySlot(key);
  if (IDEF[key].slot) G.hero.items[slot] = shopGear(key);
  else {
    G.hero.items[slot] = key;
    G.hero.counts[slot]++;
  }
  heroRefresh();
  EV.emit(E.itemTrade, G.hero.x, 0, G.hero.z, ITEM_KEYS.indexOf(key), 1);
}

/** Why the hero can't sell the item in `slot` now, or ''. */
export function sellCheck(slot: number): string {
  const it = itemAt(slot);
  if (!it) return why('emptySlot');
  if (typeof it === 'object' && it.keep) return why('keptGear');
  return typeof it === 'object' && it.curse ? why('cursedSell') : tradeCheck();
}

/** Why the cursed gear in `slot` can't be purified now, or ''. */
export function purifyCheck(slot: number): string {
  const it = itemAt(slot);
  if (typeof it !== 'object' || !it?.curse) return why('noCurse');
  const block = tradeCheck();
  if (block) return block;
  return wallet(HUMAN).gold < purifyGold(it) ? why('noGold') : '';
}

export function purifyApply(slot: number): void {
  const it = itemAt(slot);
  if (typeof it !== 'object' || !it?.curse) return;
  purify(it);
  heroRefresh();
}

/** Gold for selling shop item k back. */
export const itemSell = (k: ItemKey): number => Math.floor(IDEF[k].gold * HERO.sell);

export function sellApply(slot: number): void {
  const it = itemAt(slot);
  if (!it) return;
  if (typeof it === 'object') {
    G.hero.items[slot] = null;
    heroRefresh();
    wallet(HUMAN).gold += gearSell(it);
    runGain(IN.sale, gearSell(it), 0);
    EV.emit(E.gearSold, G.hero.x, 0, G.hero.z, gearSell(it), it.q);
    return;
  }
  takeOne(slot);
  heroRefresh();
  wallet(HUMAN).gold += itemSell(it);
  runGain(IN.sale, itemSell(it), 0);
  EV.emit(E.itemTrade, G.hero.x, 0, G.hero.z, ITEM_KEYS.indexOf(it), 0);
}
