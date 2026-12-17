// Hero bag tidy-up: the backpack (gear by quality, then item level, descending) and the consumable bar (same-key
// stacks merged, in ITEM_KEYS order) are sorted on their own, empties last; equipment slots never move.

import { BAG0, POT0 } from '../data/hero.ts';
import type { Gear } from '../gear/gear.ts';
import { gearGain } from '../units/power.ts';
import { type Carried, ITEM_KEYS, stackOf } from './hero.ts';

function orderGear(gear: Array<[Gear, number]>, gain: boolean): void {
  const score = new Map<Gear, number>();
  if (gain) for (const [g] of gear) score.set(g, gearGain(g));
  gear.sort((a, b) => (score.get(b[0]) ?? 0) - (score.get(a[0]) ?? 0) || b[0].q - a[0].q || b[0].lv - a[0].lv);
}
function sortRange(items: Array<Carried | null>, counts: number[], start: number, end: number, gain = false): void {
  const total = new Map<string, number>();
  const gear: Array<[Gear, number]> = [];
  for (let s = start; s < end; s++) {
    const it = items[s];
    if (it === null) continue;
    if (typeof it === 'string') total.set(it, (total.get(it) ?? 0) + counts[s]);
    else gear.push([it, counts[s]]);
  }
  orderGear(gear, gain);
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

/** Rearranges the backpack and the consumable bar in place; nothing crosses between them or into equipment. */
export function sortBag(items: Array<Carried | null>, counts: number[], gain = false): void {
  sortRange(items, counts, BAG0, POT0, gain);
  sortRange(items, counts, POT0, items.length);
}
