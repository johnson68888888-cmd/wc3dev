// The hero brain and cursed gear: wear or keep a curse only where a shop can lift it and the purse pays; at the
// shop it purifies; with no shop it leaves cursed drops in the bag and its worn curse alone.
import { expect, test } from 'vitest';
import { bDestroy } from '../buildings/buildings.ts';
import { BAG0 } from '../data/hero.ts';
import { Q } from '../data/quality.ts';
import { withHero } from '../dev/test-fixtures.ts';
import { purifyGold } from '../gear/curses.ts';
import type { Gear } from '../gear/gear.ts';
import { heroRefresh } from '../heroes/hero.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { cleansable, cleanse, cleanseOrder, cursedSlot, kitChange } from './hero-kit.ts';

const cursed = (): Gear => ({ base: 'ring', q: Q.purple, lv: 4, aff: [{ k: 'dmg', v: 40 }], curse: 'thirst' });

test('a worn curse is purified at the shop the moment the purse covers it', () => {
  const { hero } = withHero();
  command({ t: 'heroPilot', on: true });
  const g = cursed();
  G.hero.items[0] = g;
  heroRefresh();
  wallet(HUMAN).gold = purifyGold(g) - 1;
  expect(cursedSlot(hero)).toBe(-1);
  wallet(HUMAN).gold = purifyGold(g);
  expect(cursedSlot(hero)).toBe(0);
  expect(cleanseOrder(hero)).toBe(1);
  expect(cleanse(1)).toBe(true);
  expect(g.curse).toBeUndefined();
  expect(wallet(HUMAN).gold).toBe(0);
});

test('with no shop standing a cursed drop stays in the bag and a worn curse is left alone', () => {
  const { hero, shop } = withHero();
  const g = cursed();
  G.hero.items[BAG0] = g;
  wallet(HUMAN).gold = 5000;
  heroRefresh();
  expect(cleansable(hero, g)).toBe(true);
  expect(kitChange(hero)).toBe(BAG0);
  bDestroy(shop, true);
  G.hero.items[BAG0] = { ...g };
  expect(cleansable(hero, g)).toBe(false);
  expect(kitChange(hero)).toBe(0);
  G.hero.items[0] = g;
  expect(cursedSlot(hero)).toBe(-1);
  expect(cleanseOrder(hero)).toBe(0);
});
