// Bag tidy-up (hero-sort.ts): the backpack sorts gear by quality, the consumable bar merges stacks in ITEM_KEYS order,
// counts are conserved, worn slots never move; the sortBag command.

import { type Rng, rngStream } from '@wc3dev/core';
import { expect, test } from 'vitest';
import { BAG0, HERO_TOTAL_SLOTS, POT0 } from '../data/hero.ts';
import { IDEF, type ItemKey, isConsumable } from '../data/items.ts';
import { Q } from '../data/quality.ts';
import { freshGame, withHero } from '../dev/test-fixtures.ts';
import { rollGear } from '../gear/gear.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { type Carried, ITEM_KEYS, stackOf } from './hero.ts';
import { sortBag } from './hero-sort.ts';

const rng = (): Rng => rngStream(4, 'sort');
const potions = ITEM_KEYS.filter((k) => isConsumable(IDEF[k]));
const stacked = potions.filter((k) => stackOf(k) > 1);
const sum = (items: Array<Carried | null>, counts: number[], k: ItemKey): number =>
  items.reduce<number>((a, it, s) => a + (it === k ? counts[s] : 0), 0);
/** An empty inventory: items and counts. */
const empty = (): [Array<Carried | null>, number[]] => [
  Array<Carried | null>(HERO_TOTAL_SLOTS).fill(null),
  Array<number>(HERO_TOTAL_SLOTS).fill(0),
];

test('sortBag: the backpack sorts gear by quality, empties last; worn slots stay', () => {
  const r = rng();
  const [items, counts] = empty();
  const worn = rollGear(Q.green, 5, r);
  const low = rollGear(Q.white, 5, r);
  const high = rollGear(Q.orange, 5, r);
  items[0] = worn;
  items[BAG0 + 1] = low;
  items[BAG0 + 4] = high;
  sortBag(items, counts);
  expect(items[0]).toBe(worn);
  expect(items.slice(BAG0, BAG0 + 3)).toEqual([high, low, null]);
});

test('sortBag: the consumable bar merges stacks up to stackOf in ITEM_KEYS order; totals are conserved', () => {
  const k = stacked[0] as ItemKey;
  const [a, b] = potions as [ItemKey, ItemKey];
  const [items, counts] = empty();
  items[POT0] = b;
  counts[POT0] = 1;
  items[POT0 + 1] = a;
  counts[POT0 + 1] = 1;
  items[POT0 + 2] = a;
  counts[POT0 + 2] = 1;
  sortBag(items, counts);
  expect(items.indexOf(a)).toBeLessThan(items.indexOf(b));
  expect(sum(items, counts, a)).toBe(2);
  expect(sum(items, counts, b)).toBe(1);
  expect(items.slice(0, POT0).every((it) => it === null)).toBe(true);
  expect(stackOf(k)).toBeGreaterThan(1);
});

test('sortBag: idempotent', () => {
  const r = rng();
  const [items, counts] = empty();
  items[BAG0] = rollGear(Q.green, 3, r);
  items[BAG0 + 3] = rollGear(Q.blue, 3, r);
  items[POT0 + 2] = stacked[0] as ItemKey;
  counts[POT0 + 2] = 2;
  sortBag(items, counts);
  const [i1, c1] = [[...items], [...counts]];
  sortBag(items, counts);
  expect(items).toEqual(i1);
  expect(counts).toEqual(c1);
});

test('sortBag command: refused without a hero, otherwise sorts G.hero in place', () => {
  freshGame();
  expect(command({ t: 'sortBag' })).toBe('noHero');
  withHero();
  const k = stacked[0] as ItemKey;
  G.hero.items[POT0 + 1] = k;
  G.hero.counts[POT0 + 1] = 1;
  G.hero.items[POT0 + 2] = k;
  G.hero.counts[POT0 + 2] = 2;
  const gBag = rollGear(Q.orange, 5, rng());
  G.hero.items[BAG0 + 2] = gBag;
  expect(command({ t: 'sortBag' })).toBe('');
  expect(G.hero.items[BAG0]).toEqual(gBag);
  expect(G.hero.items[POT0]).toBe(k);
  expect(G.hero.counts[POT0]).toBe(3);
  expect(G.hero.items[POT0 + 1]).toBe(null);
  expect(G.hero.items.slice(0, BAG0).every((it) => it === null)).toBe(true);
});
