// Ground loot recycling (design/gear.md 地面装备回收): auto-salvage on pickup, the salvage of what dropCap pushes
// out, the dawn reclaim of low gear on the ground. All pay the forge's salvage yield (data/forge.ts SALVAGE). No DOM.

import { MAT_KEYS, type MatCost, type MatKey, SALVAGE, SALVAGE_BONUS } from '../data/forge.ts';
import { GEAR_AUTO, LOOT } from '../data/loot.ts';
import { E, EV } from '../sim/events.ts';
import { type Drop, G } from '../sim/game-state.ts';
import type { GearOptions } from '../sim/loot-state.ts';
import { why } from '../sim/reason.ts';
import { SR } from '../sim/sim-rng.ts';
import { type Gear, isGrowth } from './gear.ts';
import { emptyHoles } from './gems.ts';

/** How gear was melted (E.lootMelt id): auto-salvaged on pickup, pushed out by dropCap, or the dawn reclaim. */
export const MELT = { auto: 0, evict: 1, reclaim: 2 } as const;
export type MeltHow = (typeof MELT)[keyof typeof MELT];

/** Adds the materials salvaging gear of quality q yields (data/forge.ts SALVAGE) to `sum`. */
export function addYield(sum: Partial<Record<MatKey, number>>, q: number): void {
  const c: MatCost = SALVAGE[q] ?? {};
  for (const k of MAT_KEYS) sum[k] = (sum[k] ?? 0) + (c[k] ?? 0);
}

/** Pays g's salvage yield: its materials, the bonus roll, the stone in its socket. */
export function meltGear(g: Gear): void {
  addYield(G.mats, g.q);
  const bonus = SALVAGE_BONUS[g.q];
  if (bonus && SR.loot() < bonus.odds) G.mats[bonus.mat]++;
  emptyHoles(g);
}

/** Melts g lying (or about to lie) at (x, z) and tells the view how. */
export function melt(g: Gear, x: number, z: number, how: MeltHow): void {
  meltGear(g);
  EV.emit(E.lootMelt, x, 0, z, g.q, how);
}

/** Gear auto-salvage and the reclaim never take: growth, set, and legendary gear. */
export const spared = (g: Gear): boolean =>
  isGrowth(g) || !!g.set || !!g.leg || !!g.keep || !!g.art || !!g.ink || !!g.shop;

/** Whether g melts on pickup under the match's auto-salvage choice. */
export const autoMelts = (g: Gear): boolean => g.q <= G.loot.auto && !spared(g);

/** A hero put-down of the last LOOT.lockT s: safe from eviction and the reclaim. */
export const kept = (d: Drop): boolean => d.lock && G.time - d.t < LOOT.lockT;

/** Whether the dawn reclaim takes drop d. */
export const reclaimable = (d: Drop): boolean => d.gear.q <= LOOT.reclaimQ && !spared(d.gear) && !kept(d);

/** How many drops the reclaim would take now. Allocates nothing. */
export function reclaimCount(): number {
  let n = 0;
  for (const d of G.loot.drops) if (reclaimable(d)) n++;
  return n;
}

/** Why the reclaim can't run now, or '' (by day, with something to take). */
export function reclaimCheck(): string {
  if (G.night) return why('reclaimNight');
  return reclaimCount() > 0 ? '' : why('noReclaim');
}

/** Salvages every reclaimable drop on the ground. */
export function reclaimApply(): void {
  const drops = G.loot.drops;
  for (let k = drops.length - 1; k >= 0; k--) {
    const d = drops[k] as Drop;
    if (!reclaimable(d)) continue;
    drops.splice(k, 1);
    melt(d.gear, d.x, d.z, MELT.reclaim);
  }
}

/** Why the auto-salvage choice can't be set to q, or '' (-1 off, else a quality up to LOOT.autoMax). */
export function lootAutoCheck(q: number, o?: GearOptions): string {
  if (!Number.isInteger(q) || q < -1 || q > LOOT.autoMax) return why('noChoice');
  if (o === undefined) return '';
  const valid =
    o &&
    [0, ...GEAR_AUTO.radii].includes(o.radius) &&
    [0, ...GEAR_AUTO.caps].includes(o.cap) &&
    GEAR_AUTO.reserves.some((n) => n === o.reserve) &&
    Number.isInteger(o.priority) &&
    o.priority >= 0 &&
    o.priority < GEAR_AUTO.priorities.length;
  return valid ? '' : why('noChoice');
}
export function lootAutoApply(q: number, o?: GearOptions): void {
  G.loot.auto = q;
  if (o) G.loot.options = { radius: o.radius, cap: o.cap, reserve: o.reserve, priority: o.priority };
}
