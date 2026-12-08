// Gear on the ground and the hero: pickup when it walks by or is sent to an item, items left too long fly to it,
// putting gear down. No DOM.

import { GROWTH } from './data/growth.ts';
import { LOOT } from './data/loot.ts';
import { E, EV } from './events.ts';
import { type Drop, G } from './game-state.ts';
import { type Gear, isGrowth, isWeapon } from './gear.ts';
import { heroRefresh, heroUnit } from './hero.ts';
import type { DropId } from './ids.ts';
import { dropGear } from './loot.ts';
import { why } from './reason.ts';
import { uOrder } from './unit-orders.ts';

/** How many carried gear items pass f (a plain loop: lootStep asks per step for each drop at the hero's feet). */
function carried(f: (it: Gear) => boolean): number {
  const items = G.hero.items;
  let n = 0;
  for (let s = 0; s < items.length; s++) {
    const it = items[s];
    if (typeof it === 'object' && it && f(it)) n++;
  }
  return n;
}
function carriesLegend(leg: string): boolean {
  const items = G.hero.items;
  for (let s = 0; s < items.length; s++) {
    const it = items[s];
    if (typeof it === 'object' && it?.leg === leg) return true;
  }
  return false;
}

/** Why the hero can't carry g now, or '' (a free slot; one weapon at most). Allocates nothing. */
export function carryCheck(g: Gear): string {
  if (!G.hero.items.includes(null)) return why('bagFull');
  if (isWeapon(g) && carried(isWeapon) > 0) return why('oneWeapon');
  if (isGrowth(g) && carried(isGrowth) >= GROWTH.carry) return why('growthMax', GROWTH.carry);
  return g.leg && carriesLegend(g.leg) ? why('legendDup') : '';
}

function take(k: number): void {
  const d = G.loot.drops[k] as Drop;
  G.loot.drops.splice(k, 1);
  const slot = G.hero.items.indexOf(null);
  G.hero.items[slot] = d.gear;
  heroRefresh();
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
    else if (!far && carryCheck(d.gear) === '') take(k);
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
  heroRefresh();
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
