// Growth gear: the blood blade drops from chiefs / mid bosses, grows an attack point per `per` hero kills while
// carried, awakens at the cap (lifesteal on hero shots), and at most GROWTH.carry are carried.
import { rngStream } from '@wc3dev/core';
import { expect, test } from 'vitest';
import { BLOODBLADE, GROWTH } from './data/growth.ts';
import { HERO, HERO_TOTAL_SLOTS } from './data/hero.ts';
import { G } from './game-state.ts';
import { awakened, type Gear, gearName, gearStats, rollGrowth } from './gear.ts';
import { heroRefresh } from './hero.ts';
import { heroKill, heroSteal } from './legend.ts';
import { lootRoll } from './loot.ts';
import { carryCheck } from './pickup.ts';
import { why } from './reason.ts';
import { freshGame, withHero } from './test-fixtures.ts';
import { Z, zSpawn } from './zombies.ts';

test('chiefs drop the blood blade now and then, plain at first', () => {
  freshGame();
  let g: Gear | undefined;
  let count = 0;
  for (let n = 0; n < 200; n++) {
    lootRoll('chief', 0, 0);
    const grown = G.loot.drops.filter((d) => d.gear.grow !== undefined);
    count += grown.length;
    g ??= grown[0]?.gear;
    G.loot.drops.length = 0;
  }
  expect(g).toBeDefined();
  if (!g) return;
  expect(g.base).toBe(BLOODBLADE.base);
  expect(gearName(g)).toBe(`${BLOODBLADE.name}（${g.lv} 级）`);
  expect(count).toBeLessThan(200 * GROWTH.drop.chief * 2);
});

test('hero kills grow it a point per `per`, up to the cap; it then awakens and steals life', () => {
  const { hero } = withHero();
  const g = rollGrowth(5, rngStream(1, 't'));
  G.hero.items[0] = g;
  heroRefresh();
  const base = gearStats(g).dmg;
  const dmg = hero.def.dmg;
  const i = zSpawn(0, hero.x + 30, hero.z, true);
  for (let n = 0; n < BLOODBLADE.per; n++) heroKill(i);
  expect(gearStats(g).dmg).toBe(base + 1);
  expect(hero.def.dmg).toBe(dmg + 1);
  heroSteal(100);
  hero.hp = 10;
  heroSteal(100);
  expect(hero.hp).toBe(10);
  for (let n = 0; n < BLOODBLADE.per * BLOODBLADE.cap * 2; n++) heroKill(i);
  expect(awakened(g)).toBe(true);
  expect(gearStats(g).dmg).toBe(base + BLOODBLADE.cap);
  expect(g.grow).toBe(BLOODBLADE.per * BLOODBLADE.cap);
  heroSteal(100);
  expect(hero.hp).toBe(10 + 100 * BLOODBLADE.steal);
  expect(gearName(g).startsWith('觉醒·')).toBe(true);
  expect(Z.n).toBeGreaterThan(0);
});

test('at most GROWTH.carry growth items are actively equipped; overflow spills to passive backpack', () => {
  withHero();
  const r = rngStream(2, 't');
  for (let k = 0; k < GROWTH.carry; k++) G.hero.items[k] = { ...rollGrowth(3, r), base: 'amulet' };
  const extra = { ...rollGrowth(3, r), base: 'ring' as const };
  expect(carryCheck(extra)).toBe(''); // spills into passive backpack 6..11
  for (let s = HERO.slots; s < HERO_TOTAL_SLOTS; s++) G.hero.items[s] = 'potion';
  expect(carryCheck(extra)).toBe(why('growthMax', GROWTH.carry));
});
