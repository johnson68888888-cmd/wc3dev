// Hero bag tidy-up: merge same-key stacks, potions in ITEM_KEYS order, gear by quality descending, empties last.
// Active slots (0..HERO.slots-1) and passive backpack slots (HERO.slots..) are sorted separately so sorting never
// swaps unequipped loot into active slots.

import { HERO } from '../data/hero.ts';
import type { Gear } from '../gear/gear.ts';
import { type Carried, ITEM_KEYS, stackOf } from './hero.ts';

function sortRange(items: Array<Carried | null>, counts: number[], start: number, end: number): void {
  const total = new Map<string, number>();
  const gear: Array<[Gear, number]> = [];
  for (let s = start; s < end; s++) {
    const it = items[s];
    if (it === null) continue;
    if (typeof it === 'string') total.set(it, (total.get(it) ?? 0) + counts[s]);
    else gear.push([it, counts[s]]);
  }
  gear.sort((a, b) => b[0].q - a[0].q);
  const out: Array<[Carried, number]> = [];
  for (const k of ITEM_KEYS) {
    let left = total.get(k) ?? 0;
    while (left > 0) {
      const n = Math.min(left, stackOf(k));
      out.push([k, n]);
      left -= n;
    }
  }
  out.push(...gear);
  for (let s = start; s < end; s++) {
    const entry = out[s - start];
    items[s] = entry?.[0] ?? null;
    counts[s] = entry?.[1] ?? 0;
  }
}

/** Rearranges active slots and passive backpack slots in place without moving items across the boundary. */
export function sortBag(items: Array<Carried | null>, counts: number[]): void {
  const split = Math.min(HERO.slots, items.length);
  sortRange(items, counts, 0, split);
  if (items.length > split) sortRange(items, counts, split, items.length);
}
