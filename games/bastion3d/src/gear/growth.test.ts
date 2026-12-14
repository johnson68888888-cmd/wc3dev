// Growth gear: the blood blade drops from chiefs / mid bosses, grows an attack point per `per` hero kills while
// worn, awakens at the cap (lifesteal on hero shots).
import { rngStream } from '@wc3dev/core';
import { expect, test } from 'vitest';
import { BLOODBLADE, GROWTH, SOULBOX } from '../data/growth.ts';
import { freshGame, withHero } from '../dev/test-fixtures.ts';
import { heroRefresh } from '../heroes/hero.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { Z, zSpawn } from '../zombies/zombies.ts';
import { awakened, type Gear, gearName, gearStats, rollGrowth, rollSoulbox } from './gear.ts';
import { heroKill, heroSteal } from './legend.ts';
import { lootRoll } from './loot.ts';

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
  G.hero.items[2] = g;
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
  const ev = [...Array(EV.n).keys()].find((k) => EV.kind[k] === E.awakened);
  expect(ev === undefined ? -2 : EV.id[ev]).toBe(2); // the ceremony shows the blade's own slot
  expect(gearStats(g).dmg).toBe(base + BLOODBLADE.cap);
  expect(g.grow).toBe(BLOODBLADE.per * BLOODBLADE.cap);
  heroSteal(100);
  expect(hero.hp).toBe(10 + 100 * BLOODBLADE.steal);
  expect(gearName(g).startsWith('觉醒·')).toBe(true);
  expect(Z.n).toBeGreaterThan(0);
});

test('an awakened soul box steals no life (its awakening boosts its strongest affix instead)', () => {
  const { hero } = withHero();
  const box = rollSoulbox(5, rngStream(1, 'b'));
  box.ate = Array.from({ length: SOULBOX.max }, () => ({ k: 'dmg' as const, v: 1 }));
  G.hero.items[0] = box;
  heroRefresh();
  expect(awakened(box)).toBe(true);
  hero.hp = 10;
  heroSteal(100);
  expect(hero.hp).toBe(10);
});
