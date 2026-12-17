// Endgame search respects the public wave count and local tree visibility.
import { expect, test } from 'vitest';
import { ARMY } from '../data/army.ts';
import { freshGame, withHero } from '../dev/test-fixtures.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { SOL } from '../units/units.ts';
import { CELL, cellIdx, gBlock } from '../world/grid.ts';
import { vVisible } from '../world/vision.ts';
import { searchRemnants } from './sweep.ts';

function enable(): void {
  expect(command({ t: 'deputy', on: true, level: 4 })).toBe('');
}

test('only visible forest far from town is opened by the watcher during the search', () => {
  const { hero } = withHero();
  enable();
  G.hero.skills.flare = 1;
  G.finalSpawned = G.bossDead = true;
  G.waveLeft = 1;
  vVisible.fill(1);
  gBlock[cellIdx(10, 0)] = CELL.tree;
  searchRemnants(hero);
  expect(G.hero.zones).toHaveLength(0);
  hero.x = 70;
  gBlock[cellIdx(hero.x + 3, hero.z)] = CELL.tree;
  vVisible.fill(0);
  searchRemnants(hero);
  expect(G.hero.zones).toHaveLength(0);
  vVisible.fill(1);
  searchRemnants(hero);
  expect(G.hero.zones).toHaveLength(1);
});

test('a final search waits for the boss to fall and the public count to dwindle', () => {
  freshGame();
  enable();
  G.finalSpawned = true;
  G.waveLeft = ARMY.searchLeft;
  expect(searchRemnants(SOL[0])).toBe(false);
  G.bossDead = true;
  G.waveLeft++;
  expect(searchRemnants(SOL[0])).toBe(false);
  G.waveLeft--;
  expect(searchRemnants(SOL[0])).toBe(true);
  expect(SOL[0].order.kind).toBe('attack');
});
