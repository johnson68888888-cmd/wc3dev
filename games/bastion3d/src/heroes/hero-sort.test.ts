// Bag tidy-up (hero-sort.ts): stacks merged, counts conserved, gear by quality, the sortBag command.

import { type Rng, rngStream } from '@wc3dev/core';
import { expect, test } from 'vitest';
import { IDEF, type ItemKey } from '../data/items.ts';
import { Q } from '../data/quality.ts';
import { freshGame, withHero } from '../dev/test-fixtures.ts';
import { type Gear, rollGear } from '../gear/gear.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { type Carried, ITEM_KEYS, stackOf } from './hero.ts';
import { sortBag } from './hero-sort.ts';

const rng = (): Rng => rngStream(4, 'sort');
const stacked = ITEM_KEYS.filter((k) => stackOf(k) > 1);
const sum = (items: Array<Carried | null>, counts: number[], k: ItemKey): number =>
  items.reduce<number>((a, it, s) => a + (it === k ? counts[s] : 0), 0);

test('sortBag: stacks merge up to stackOf, potions in ITEM_KEYS order, gear by q descending, empties last', () => {
  const k = stacked[0];
  const max = stackOf(k);
  const r = rng();
  const low = rollGear(Q.white, 5, r);
  const high = rollGear(Q.orange, 5, r);
  const items: Array<Carried | null> = [null, low, k, null, k, high];
  const counts = [0, 1, max - 1, 0, 2, 1];
  const before = sum(items, counts, k);
  sortBag(items, counts);
  expect(items[0]).toBe(k);
  expect(counts[0]).toBe(max);
  expect(items[1]).toBe(k);
  expect(counts[1]).toBe(before - max);
  expect((items[2] as Gear).q).toBeGreaterThanOrEqual((items[3] as Gear).q);
  expect(items[2]).toBe(high);
  expect(items[3]).toBe(low);
  expect(items.slice(4)).toEqual([null, null]);
  expect(counts.slice(4)).toEqual([0, 0]);
});

test('sortBag: different potions follow ITEM_KEYS order and totals are conserved', () => {
  const [a, b] = ITEM_KEYS;
  const items: Array<Carried | null> = [b, null, a, b, a, null];
  const counts = [1, 0, 1, 1, 1, 0];
  sortBag(items, counts);
  const first = items.indexOf(a);
  const second = items.indexOf(b);
  expect(first).toBeLessThan(second);
  expect(sum(items, counts, a)).toBe(2);
  expect(sum(items, counts, b)).toBe(2);
  expect(IDEF[a].name).toBeTruthy();
});

test('sortBag: idempotent', () => {
  const r = rng();
  const items: Array<Carried | null> = [
    rollGear(Q.green, 3, r),
    stacked[0],
    null,
    rollGear(Q.blue, 3, r),
    stacked[0],
    null,
  ];
  const counts = [1, 2, 0, 1, 2, 0];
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
  const k = stacked[0];
  G.hero.items[1] = k;
  G.hero.counts[1] = 1;
  G.hero.items[4] = k;
  G.hero.counts[4] = 2;
  const gBag = rollGear(Q.orange, 5, rng());
  G.hero.items[8] = gBag;
  expect(command({ t: 'sortBag' })).toBe('');
  expect(G.hero.items[0]).toBe(k);
  expect(G.hero.items[6]).toEqual(gBag); // backpack stays sorted within slots 6..11, never enters active 0..5
  expect(G.hero.items[0]).toBe(k);
  expect(G.hero.counts[0]).toBe(3);
  expect(G.hero.items[1]).toBe(null);
  expect(command({ t: 'sortBag' })).toBe('');
});
