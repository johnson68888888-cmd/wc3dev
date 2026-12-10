// Gear on the ground and the hero: pickup into active slots (0..HERO.slots-1) or extra passive backpack slots
// (HERO.slots..HERO_TOTAL_SLOTS-1), items left too long fly to the hero, putting gear down, active equip checks. No
// DOM.

import { GROWTH } from './data/growth.ts';
import { HERO, HERO_TOTAL_SLOTS } from './data/hero.ts';
import { LOOT } from './data/loot.ts';
import { E, EV } from './events.ts';
import { type Drop, G } from './game-state.ts';
import { type Gear, isGrowth, isWeapon } from './gear.ts';
import { heroRefresh, heroUnit, slotOk } from './hero.ts';
import type { DropId } from './ids.ts';
import { dropGear } from './loot.ts';
import { why } from './reason.ts';
import { uOrder } from './unit-orders.ts';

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
function pickupSlot(g: Gear): number {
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

/** Per step: items near the living hero are picked up, items left too long fly to it. */
export function lootStep(): void {
  const s = heroUnit();
  if (!s) return;
  const drops = G.loot.drops;
  for (let k = drops.length - 1; k >= 0; k--) {
    const d = drops[k] as Drop;
    const dx = d.x - s.x;
    const dz = d.z - s.z;
    const far = dx * dx + dz * dz > LOOT.pickR * LOOT.pickR; // no Math.hypot call: its doubles are boxed per drop
    if (d.lock) d.lock = !far;
    else if (!far && pickupSlot(d.gear) >= 0) take(k);
    else if (G.time - d.t >= LOOT.flyAfter && far) fly(d, s.x, s.z);
  }
}

function fly(d: Drop, x: number, z: number): void {
  const a = Math.atan2(d.z - z, d.x - x);
  d.x = x + Math.cos(a) * LOOT.flyR;
  d.z = z + Math.sin(a) * LOOT.flyR;
  d.t = G.time;
  EV.emit(E.itemFly, d.x, 0, d.z, d.gear.q, d.id);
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

/** Takes drop `id` now when the hero stands at it (even gear it put down itself), else walks the hero there:
 *  lootStep takes it on arrival. No state is kept, so another order simply cancels the walk. */
export function pickupApply(id: DropId): void {
  const k = dropIndex(id);
  const s = heroUnit();
  if (k < 0 || !s) return;
  const d = G.loot.drops[k] as Drop;
  if ((d.x - s.x) ** 2 + (d.z - s.z) ** 2 <= LOOT.pickR * LOOT.pickR) take(k);
  else uOrder([s], 'move', d.x, d.z);
}
