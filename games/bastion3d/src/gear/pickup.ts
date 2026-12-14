// Gear on the ground and the hero: explicit manual click/order pickup into active slots (0..HERO.slots-1) or passive
// backpack (HERO.slots..HERO_TOTAL_SLOTS-1), putting gear down, active equip checks. Never auto-picks up. No DOM.

import { GROWTH } from '../data/growth.ts';
import { HERO, HERO_TOTAL_SLOTS } from '../data/hero.ts';
import { LOOT } from '../data/loot.ts';
import { heroRefresh, heroUnit, slotOk } from '../heroes/hero.ts';
import { E, EV } from '../sim/events.ts';
import { type Drop, G } from '../sim/game-state.ts';
import type { DropId } from '../sim/ids.ts';
import { why } from '../sim/reason.ts';
import { uOrder } from '../units/unit-orders.ts';
import { type Gear, isGrowth, isWeapon } from './gear.ts';
import { dropGear } from './loot.ts';

/** How many active carried gear items (slots 0..HERO.slots-1, skipping `skip`) pass f. Allocates nothing. */
function activeCarried(f: (it: Gear) => boolean, skip = -1): number {
  const items = G.hero.items;
  let n = 0;
  for (let s = 0; s < HERO.slots; s++) {
    if (s === skip) continue;
    const it = items[s];
    if (typeof it === 'object' && it && f(it)) n++;
  }
  return n;
}
function activeLegend(leg: string, skip = -1): boolean {
  const items = G.hero.items;
  for (let s = 0; s < HERO.slots; s++) {
    if (s === skip) continue;
    const it = items[s];
    if (typeof it === 'object' && it?.leg === leg) return true;
  }
  return false;
}

function freeSlot(from: number, to: number): number {
  const items = G.hero.items;
  for (let s = from; s < to; s++) if (items[s] === null) return s;
  return -1;
}

/** Why `g` cannot occupy an active equipped slot (skipping `skip` when swapping into that slot), or ''. */
function equipCheck(g: Gear, skip = -1): string {
  const k = equipLimit(g, skip);
  return k === 'growthMax' ? why(k, GROWTH.carry) : k === '' ? '' : why(k);
}

/** The equip limit `g` breaks in an active slot, or '': equipCheck without building the code (lootStep asks per
 *  step). */
function equipLimit(g: Gear, skip = -1): 'oneWeapon' | 'growthMax' | 'legendDup' | '' {
  if (isWeapon(g) && activeCarried(isWeapon, skip) > 0) return 'oneWeapon';
  if (isGrowth(g) && activeCarried(isGrowth, skip) >= GROWTH.carry) return 'growthMax';
  return g.leg && activeLegend(g.leg, skip) ? 'legendDup' : '';
}

/** First slot `g` can land in on pickup: active 0..5 if equippable with room, else passive backpack 6..11, else -1. */
export function pickupSlot(g: Gear): number {
  if (equipLimit(g) === '') {
    const active = freeSlot(0, HERO.slots);
    if (active >= 0) return active;
  }
  return freeSlot(HERO.slots, HERO_TOTAL_SLOTS);
}

/** Why the hero can't carry g now, or ''. Extra weapons / overflow gear land in the passive 6-slot backpack. */
export function carryCheck(g: Gear): string {
  if (pickupSlot(g) >= 0) return '';
  return freeSlot(0, HERO.slots) >= 0 ? equipCheck(g) : why('bagFull');
}

/** Why moving / swapping `from` and `to` is refused (active equip limits and curse lock), or ''. */
export function moveCheck(from: number, to: number): string {
  if (!slotOk(from) || !slotOk(to) || from === to) return why('noSlot');
  const a = G.hero.items[from];
  const b = G.hero.items[to];
  const aActive = from < HERO.slots;
  const bActive = to < HERO.slots;
  if (aActive && !bActive && typeof a === 'object' && a?.curse) return why('cursedDrop');
  if (bActive && !aActive && typeof b === 'object' && b?.curse) return why('cursedDrop');
  if (!aActive && bActive && typeof a === 'object' && a) {
    const r = equipCheck(a, to);
    if (r) return r;
  }
  if (!bActive && aActive && typeof b === 'object' && b) {
    const r = equipCheck(b, from);
    if (r) return r;
  }
  return '';
}

function take(k: number): void {
  const d = G.loot.drops[k] as Drop;
  const slot = pickupSlot(d.gear);
  if (slot < 0) return;
  G.loot.drops.splice(k, 1);
  G.hero.items[slot] = d.gear;
  if (slot < HERO.slots) heroRefresh();
  EV.emit(E.itemPick, d.x, 0, d.z, d.gear.q, slot);
}

/** Per step: completes an explicit manual pickup order once the hero walks within LOOT.pickR (no auto-pickup). */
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
  if (pickupSlot(d.gear) >= 0) take(k);
}

/** Why the hero can't put down the item in `slot` now, or '' (gear only: shop items are sold). */
export function dropCheck(slot: number): string {
  const it = G.hero.items[slot];
  if (!it) return why('emptySlot');
  if (typeof it !== 'object') return why('shopSellOnly');
  if (it.curse) return why('cursedDrop');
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
  return carryCheck((G.loot.drops[k] as Drop).gear);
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
  return near.some((d) => pickupSlot(d.gear) >= 0) ? '' : why('bagFull');
}

/** The hero takes every drop within LOOT.areaR of quality ≥ min that fits, the best first, where it stands. */
export function pickAreaApply(min: number): void {
  const s = heroUnit();
  if (!s) return;
  for (const d of areaDrops(min, s.x, s.z)) if (pickupSlot(d.gear) >= 0) take(dropIndex(d.id));
}
