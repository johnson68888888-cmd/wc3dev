// Cursed gear: purple / orange drops at the curse odds with stronger affixes; stuck (no sell, drop, salvage); thirst
// blocks heals, bleed drains to a floor; purifying at a shop for gold keeps part of the affixes.
import { rngStream } from '@wc3dev/core';
import { expect, test } from 'vitest';
import { CURSE, CURSED } from '../data/curses.ts';
import { Q } from '../data/quality.ts';
import { runSim, withHero } from '../dev/test-fixtures.ts';
import { heroRefresh } from '../heroes/hero.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { hpRate } from './curses.ts';
import { type Gear, gearName, rollGear } from './gear.ts';

const cursed = (curse: 'thirst' | 'bleed'): Gear => ({
  base: 'ring',
  q: Q.purple,
  lv: 4,
  aff: [{ k: 'dmg', v: 10 }],
  curse,
});

test('purple and orange drops turn cursed at the odds, with stronger affixes and a name that says so', () => {
  const r = rngStream(4, 'test');
  let n = 0;
  for (let i = 0; i < 2000; i++) {
    const g = rollGear(Q.purple, 6, r);
    if (g.curse) {
      n++;
      expect(gearName(g).startsWith('诅咒·')).toBe(true);
    }
    expect(rollGear(Q.blue, 6, r).curse).toBeUndefined();
  }
  expect(n / 2000).toBeGreaterThan(CURSED.odds - 0.025);
  expect(n / 2000).toBeLessThan(CURSED.odds + 0.025);
});

test('cursed gear sticks: no sale, drop or salvage; purify at a shop for gold', () => {
  withHero();
  const g = cursed('thirst');
  G.hero.items[0] = g;
  heroRefresh();
  expect(command({ t: 'sell', slot: 0 })).toBe('cursedSell');
  expect(command({ t: 'dropItem', slot: 0 })).toBe('cursedDrop');
  expect(command({ t: 'salvage', slot: 0 })).toBe('cursedSalvage');
  const gold = wallet(HUMAN).gold;
  expect(command({ t: 'purify', slot: 0 })).toBe('');
  expect(wallet(HUMAN).gold).toBe(gold - CURSED.gold - CURSED.perLv * g.lv);
  expect(g.curse).toBeUndefined();
  expect(g.aff[0].v).toBe(10 * CURSED.keep);
  expect(command({ t: 'purify', slot: 0 })).toBe('noCurse');
});

test('thirst blocks the hero heals; bleed drains it down to the floor', () => {
  const { hero } = withHero();
  G.hero.items[0] = cursed('thirst');
  G.hero.items[1] = 'potion';
  heroRefresh();
  hero.hp = 50;
  expect(command({ t: 'use', slot: 1 })).toBe('cursedHeal');
  G.hero.items[0] = cursed('bleed');
  heroRefresh();
  hero.hp = hero.def.hp;
  runSim(1);
  // regen (data/vitals.ts) keeps running against the drain
  expect(hero.def.hp - hero.hp).toBeCloseTo(hero.def.hp * (CURSE.bleed.drain ?? 0) - hero.def.regen, 0);
  // the panel's hp rate is the same net loss, not the bare regen
  expect(hpRate(hero)).toBeCloseTo(hero.def.regen - hero.def.hp * (CURSE.bleed.drain ?? 0), 6);
  runSim(200);
  expect(hero.hp).toBeCloseTo(hero.def.hp * (CURSE.bleed.floor ?? 0), 0);
  expect(hpRate(hero)).toBe(hero.def.regen); // at the floor the drain stops
  expect(hero.alive).toBe(true);
});
