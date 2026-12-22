// Endgame search respects the public wave count and local tree visibility.

import { expect, test } from 'vitest';
import { ARMY } from '../data/army.ts';
import { ZTYPE } from '../data/zombies.ts';
import { freshGame, withHero } from '../dev/test-fixtures.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { SOL } from '../units/units.ts';
import { CELL, cellIdx, gBlock } from '../world/grid.ts';
import { vVisible } from '../world/vision.ts';
import { closingGap } from '../zombies/zombie-move.ts';
import { zSpawn } from '../zombies/zombies.ts';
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

test('a late search can cover a larger stranded group, with stable destinations across short intervals', () => {
  freshGame();
  enable();
  G.finalSpawned = G.bossDead = true;
  G.waveLeft = 23;
  vVisible.fill(0);
  const i = zSpawn(ZTYPE.walker, 10, 10, true, 1);
  expect(closingGap(i)).toBe(false);
  G.time = G.nextWave + G.rules.waveGap * ARMY.sweepDelay + 1;
  expect(closingGap(i)).toBe(true);
  const s = SOL[0];
  expect(searchRemnants(s)).toBe(true);
  const { x, z } = s.order;
  G.time += 2;
  expect(searchRemnants(s)).toBe(true);
  expect([s.order.x, s.order.z]).toEqual([x, z]);
  G.waveLeft = ARMY.sweepLeft + 1;
  expect(closingGap(i)).toBe(false);
  expect(searchRemnants(s)).toBe(false);
  G.time = G.nextWave + G.rules.waveGap * ARMY.stalledDelay + 1;
  expect(closingGap(i)).toBe(true);
  expect(searchRemnants(s)).toBe(true);
  G.waveLeft = ARMY.sweepLeft * 2 + 1;
  expect(closingGap(i)).toBe(false);
  expect(searchRemnants(s)).toBe(false);
});
