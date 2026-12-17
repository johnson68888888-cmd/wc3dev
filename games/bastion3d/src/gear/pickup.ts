// Gear on the ground and the hero: explicit manual click/order pickup into the gear's own equipment slot (0..5, one per
// GEAR_SLOTS entry) or backpack. Optional proximity pickup never moves the hero.

import { BAG0, HERO, POT0 } from '../data/hero.ts';
import { LOOT } from '../data/loot.ts';
import { type Carried, heroRefresh, heroUnit, slotOk } from '../heroes/hero.ts';
import { E, EV } from '../sim/events.ts';
import { type Drop, G } from '../sim/game-state.ts';
import type { DropId } from '../sim/ids.ts';
import { why } from '../sim/reason.ts';
import { uOrder } from '../units/unit-orders.ts';
import { type Gear, gearSlot } from './gear.ts';
import { dropGear } from './loot.ts';
import { autoMelts, MELT, melt } from './reclaim.ts';

function freeSlot(from: number, to: number): number {
  const items = G.hero.items;
  for (let s = from; s < to; s++) if (items[s] === null) return s;
  return -1;
}

/** Whether `it` may sit in slot s: an equipment slot takes only gear of its own slot, the backpack only gear, the
 *  consumable bar only shop consumables. Empty fits anywhere. */
export function slotFits(it: Carried | null, s: number): boolean {
  if (it === null) return true;
  if (s >= POT0) return typeof it === 'string';
  if (typeof it === 'string') return false;
  return s >= BAG0 || gearSlot(it) === s;
}

/** First slot `g` can land in: its own equipment slot when empty, else the first free backpack slot, else -1. */
export function pickupSlot(g: Gear): number {
  const own = gearSlot(g);
  return G.hero.items[own] === null ? own : freeSlot(BAG0, POT0);
}

/** Why the hero can't carry g now, or ''. */
export const carryCheck = (g: Gear): string => (pickupSlot(g) >= 0 ? '' : why('bagFull'));

/** Where a click on slot i moves its gear: backpack gear to its equipment slot, equipped gear to a free backpack
 *  slot (-1: nowhere). */
export function equipTarget(i: number): number {
  const it = G.hero.items[i];
  if (typeof it !== 'object' || it === null) return -1;
  return i >= BAG0 ? gearSlot(it) : freeSlot(BAG0, POT0);
}

/** Why moving / swapping `from` and `to` is refused (slot kinds), or ''. */
export function moveCheck(from: number, to: number): string {
  if (!slotOk(from) || !slotOk(to) || from === to) return why('noSlot');
  const a = G.hero.items[from];
  const b = G.hero.items[to];
  if (!slotFits(a, to) || !slotFits(b, from)) return why('wrongSlot');
  return '';
}

function take(k: number): void {
  const d = G.loot.drops[k] as Drop;
  if (autoMelts(d.gear)) {
    G.loot.drops.splice(k, 1);
    melt(d.gear, d.x, d.z, MELT.auto);
    return;
  }
  const slot = pickupSlot(d.gear);
  if (slot < 0) return;
  G.loot.drops.splice(k, 1);
  G.hero.items[slot] = d.gear;
  if (slot < HERO.slots) heroRefresh();
  EV.emit(E.itemPick, d.x, 0, d.z, d.gear.q, slot);
}

/** Per step: completes an explicit manual pickup order once the hero walks within LOOT.pickR. */
export function lootStep(): void {
  const id = G.hero.pickId;
  if (!id) return;
  const s = heroUnit();
  if (!s) {
    G.hero.pickId = 0;
    return;
  }
  const k = dropIndex(id);
  if (k < 0) {
    G.hero.pickId = 0;
    return;
  }
  const d = G.loot.drops[k] as Drop;
  const dx = d.x - s.x;
  const dz = d.z - s.z;
  if (dx * dx + dz * dz > LOOT.pickR * LOOT.pickR) return;
  G.hero.pickId = 0;
  take(k);
}

/** Why the hero can't put down the item in `slot` now, or '' (gear only: shop items are sold). */
export function dropCheck(slot: number): string {
  const it = G.hero.items[slot];
  if (!it) return why('emptySlot');
  if (typeof it !== 'object') return why('shopSellOnly');
  return heroUnit() ? '' : why('noHero');
}

/** The hero puts the gear in `slot` down where it stands; it is not picked up again until the hero walks off. */
export function dropApply(slot: number): void {
  const it = G.hero.items[slot];
  if (!it || typeof it !== 'object') return;
  G.hero.items[slot] = null;
  if (slot < HERO.slots) heroRefresh();
  dropGear(it, G.hero.x, G.hero.z, true);
}

const dropIndex = (id: DropId): number => G.loot.drops.findIndex((d) => d.id === id);

/** Why the hero can't be sent to pick up drop `id`, or '' (it must still lie there and fit in the pack). */
export function pickupCheck(id: DropId): string {
  const k = dropIndex(id);
  if (k < 0) return why('dropGone');
  if (!heroUnit()) return why('noHero');
  const g = G.loot.drops[k].gear;
  return autoMelts(g) ? '' : carryCheck(g);
}

/** Takes drop `id` now when the hero stands within LOOT.pickR, else walks the hero there and records `pickId`.
 *  Any subsequent unit order clears `pickId`, cancelling the pickup cleanly. */
export function pickupApply(id: DropId): void {
  const k = dropIndex(id);
  const s = heroUnit();
  if (k < 0 || !s) return;
  const d = G.loot.drops[k] as Drop;
  if ((d.x - s.x) ** 2 + (d.z - s.z) ** 2 <= LOOT.pickR * LOOT.pickR) {
    G.hero.pickId = 0;
    take(k);
  } else {
    uOrder([s], 'move', d.x, d.z);
    G.hero.pickId = id;
  }
}

/** Squared distance from the hero (x, z) to drop d. */
const dist2 = (d: Drop, x: number, z: number): number => (d.x - x) ** 2 + (d.z - z) ** 2;

/** Drops within LOOT.areaR of (x, z) of quality ≥ min: the best first, then the nearest. */
function areaDrops(min: number, x: number, z: number): Drop[] {
  const r2 = LOOT.areaR * LOOT.areaR;
  const near = G.loot.drops.filter((d) => d.gear.q >= min && dist2(d, x, z) <= r2);
  return near.sort((a, b) => b.gear.q - a.gear.q || dist2(a, x, z) - dist2(b, x, z) || a.id - b.id);
}

/** Why the hero can't take the drops around it of quality ≥ min now, or '' (at least one must fit). */
export function pickAreaCheck(min: number): string {
  if (!Number.isInteger(min) || min < 0) return why('noChoice');
  const s = heroUnit();
  if (!s) return why('noHero');
  const near = areaDrops(min, s.x, s.z);
  if (!near.length) return why('noLootNear');
  return near.some((d) => autoMelts(d.gear) || pickupSlot(d.gear) >= 0) ? '' : why('bagFull');
}

/** The hero takes every drop within LOOT.areaR of quality ≥ min that fits, the best first, where it stands. */
export function pickAreaApply(min: number): void {
  const s = heroUnit();
  if (!s) return;
  for (const d of areaDrops(min, s.x, s.z)) take(dropIndex(d.id));
}

/** One best nearby item per pulse. Leave deliberate put-downs and explicit orders alone. */
export function sweepNearby(x: number, z: number, radius: number): void {
  let best = -1;
  let quality = -1;
  let distance = Number.POSITIVE_INFINITY;
  for (let i = 0; i < G.loot.drops.length; i++) {
    const d = G.loot.drops[i];
    if (d.lock || d.gear.q < quality) continue;
    const d2 = dist2(d, x, z);
    if (d2 > radius * radius || (d.gear.q === quality && d2 >= distance)) continue;
    if (!autoMelts(d.gear) && pickupSlot(d.gear) < 0) continue;
    best = i;
    quality = d.gear.q;
    distance = d2;
  }
  if (best >= 0) take(best);
}
