// Locked gear (middle click, command gearKeep): it toggles, survives saving, and is never salvaged, sold, devoured,
// bag-salvaged or reclaimed; gearVer changes with every in-place change the HUD must redraw.
import { expect, test } from 'vitest';
import { SALVAGE_BAG } from '../data/forge.ts';
import { BAG0 } from '../data/hero.ts';
import { Q } from '../data/quality.ts';
import { withHero } from '../dev/test-fixtures.ts';
import { heroRefresh } from '../heroes/hero.ts';
import { sellCheck } from '../heroes/hero-shop.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { devourCheck } from './devour.ts';
import { type Gear, gearVer } from './gear.ts';
import { autoMelts, spared } from './reclaim.ts';

const bow = (): Gear => ({
  base: 'bow',
  q: Q.green,
  lv: 3,
  aff: [
    { k: 'dmg', v: 6 },
    { k: 'crit', v: 0.02 },
  ],
});

function bagged(): Gear {
  withHero();
  const g = bow();
  G.hero.items[BAG0] = g;
  heroRefresh();
  return g;
}

test('gearKeep toggles the lock; empty slots and shop items are refused', () => {
  const g = bagged();
  expect(command({ t: 'gearKeep', slot: BAG0 })).toBe('');
  expect(g.keep).toBe(true);
  expect(command({ t: 'gearKeep', slot: BAG0 })).toBe('');
  expect(g.keep).toBeUndefined();
  expect(command({ t: 'gearKeep', slot: BAG0 + 1 })).toBe('emptySlot');
});

test('locked gear is never salvaged, sold, devoured, bag-salvaged or reclaimed', () => {
  const g = bagged();
  g.keep = true;
  expect(command({ t: 'salvage', slot: BAG0 })).toBe('keptGear');
  expect(sellCheck(BAG0)).toBe('keptGear');
  expect(devourCheck(BAG0)).toBe('keptGear');
  expect(spared(g)).toBe(true);
  expect(autoMelts(g)).toBe(false);
  command({ t: 'salvageBag', q: SALVAGE_BAG.maxQ });
  expect(G.hero.items[BAG0]).toBe(g);
});

test('the lock survives a save', () => {
  bagged().keep = true;
  loadGame(saveGame());
  expect((G.hero.items[BAG0] as Gear).keep).toBe(true);
});

test('gearVer changes with every in-place change the slot must redraw', () => {
  const g = bow();
  const seen = new Set([gearVer(g)]);
  const steps: ((x: Gear) => void)[] = [
    (x) => (x.up = 1),
    (x) => (x.up = 2),
    (x) => (x.aff[1] = { k: 'hp', v: 30 }),
    (x) => (x.sock = null),
    (x) => (x.sock = 'fire'),
    (x) => (x.keep = true),
    (x) => (x.lv = 4),
  ];
  for (const step of steps) {
    step(g);
    expect(seen.has(gearVer(g))).toBe(false);
    seen.add(gearVer(g));
  }
});
