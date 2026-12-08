// Hero bag tidy-up: merge same-key stacks, potions in ITEM_KEYS order, gear by quality descending, empties last.

import type { Gear } from './gear.ts';
import { type Carried, ITEM_KEYS, stackOf } from './hero.ts';

/** Rearranges the bag in place. Counts are conserved; gear keeps its relative order within a quality (stable). */
export function sortBag(items: Array<Carried | null>, counts: number[]): void {
  const total = new Map<string, number>();
  const gear: Array<[Gear, number]> = [];
  for (let s = 0; s < items.length; s++) {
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
  for (let s = 0; s < items.length; s++) {
    items[s] = out[s]?.[0] ?? null;
    counts[s] = out[s]?.[1] ?? 0;
  }
}
