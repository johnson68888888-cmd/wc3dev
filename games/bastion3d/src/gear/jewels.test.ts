// Material stock is picked up directly and carries by color. Save/load restores tiers and quantities.
import { expect, test } from 'vitest';
import { JEWELS } from '../data/forge.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { G } from '../sim/game-state.ts';
import { grantJewel } from './jewels.ts';
import { lootRoll } from './loot.ts';

test('chip carry reaches perfect grade, without exchanging colors', () => {
  freshGame();
  grantJewel(0, 17);
  grantJewel(1, 3);
  grantJewel(2, 1);
  expect(G.mats).toMatchObject({ rubyChip: 2, ruby: 2, rubyFine: 1, jadeChip: 0, jade: 1, sapphireChip: 1 });
  const save = saveGame();
  const hash = stateHash();
  grantJewel(0);
  expect(G.mats).toMatchObject({ rubyChip: 0, ruby: 0, rubyFine: 2 });
  expect(stateHash()).not.toBe(hash);
  loadGame(save);
  expect(stateHash()).toBe(hash);
});

test('a camp guard always pays iron, even when no gear drops', () => {
  freshGame();
  for (let i = 0; i < 20; i++) lootRoll('camp', 3, 4);
  expect(G.mats.scrap).toBeGreaterThanOrEqual(40);
  expect(G.loot.drops.length).toBeLessThan(20);
});

test('boss and chief bonuses enter stock separately from item drops', () => {
  freshGame();
  lootRoll('midBoss', 3, 4);
  lootRoll('king', 4, 5);
  expect(G.mats.essence).toBe(3);
  expect(JEWELS.reduce((n, [a, b]) => n + G.mats[a] + 3 * G.mats[b], 0)).toBe(3);
  lootRoll('chief', 5, 6);
  expect(G.mats.dust).toBeGreaterThanOrEqual(1);
});
