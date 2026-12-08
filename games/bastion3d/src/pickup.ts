// Gear on the ground and the hero: pickup when it walks by, items left too long fly to it, putting gear down. No DOM.
import { GROWTH } from './data/growth.ts';
import { LOOT } from './data/loot.ts';
import { E, EV } from './events.ts';
import { type Drop, G } from './game-state.ts';
import { type Gear, isGrowth, isWeapon } from './gear.ts';
import { heroRefresh, heroUnit } from './hero.ts';
import { dropGear } from './loot.ts';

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
  if (!G.hero.items.includes(null)) return '背包已满';
  if (isWeapon(g) && carried(isWeapon) > 0) return '只能携带一把武器';
  if (isGrowth(g) && carried(isGrowth) >= GROWTH.carry) return `最多携带 ${GROWTH.carry} 件成长装备`;
  return g.leg && carriesLegend(g.leg) ? '不能携带两件同名传奇' : '';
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
  if (!it) return '这一格是空的';
  if (typeof it !== 'object') return '商店物品只能出售';
  if (it.curse) return '诅咒装备不能丢下，需要净化';
  return heroUnit() ? '' : '没有英雄';
}

/** The hero puts the gear in `slot` down where it stands; it is not picked up again until the hero walks off. */
export function dropApply(slot: number): void {
  const it = G.hero.items[slot];
  if (!it || typeof it !== 'object') return;
  G.hero.items[slot] = null;
  heroRefresh();
  dropGear(it, G.hero.x, G.hero.z, true);
}
