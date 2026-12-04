// Combat rules: towers and soldiers kill, dormant packs wake together, infection, training, defeat.
import { expect, test } from 'vitest';
import { bDestroy, BLD, placeBuilding } from './buildings.js';
import { command } from './commands.ts';
import { G } from './game.js';
import { findSpot, freeNear, freshGame, runSim } from './test-fixtures.ts';
import { popUsed, SOL } from './units.js';
import { Z, zDamage, zSpawn } from './zombies.js';

test('tower: shoots a walker in range', () => {
  freshGame();
  placeBuilding('tower', 9, 0, true);
  zSpawn(0, ...freeNear(9, 12), true);
  expect(runSim(12, () => G.kills >= 1)).toBe(true);
});

test('dormant: a far pack sleeps; hitting one wakes the rest', () => {
  freshGame();
  for (let k = 0; k < 5; k++) zSpawn(0, ...freeNear(40 + k * 0.6, 40), false);
  runSim(2);
  expect([...Z.state.slice(0, 5)]).toEqual([0, 0, 0, 0, 0]);
  zDamage(0, 1, 0, 0);
  runSim(2.5);
  expect([...Z.state.slice(0, 5)]).toEqual([1, 1, 1, 1, 1]);
});

test('infection: a killed soldier rises as a walker', () => {
  freshGame();
  const s = SOL[0];
  s.hp = 1;
  for (const o of SOL) if (o !== s) o.alive = false;
  zSpawn(0, s.x + 0.6, s.z, true);
  runSim(6, () => G.infected >= 1);
  expect([G.infected, s.alive]).toEqual([1, false]);
  expect(Z.n).toBeGreaterThanOrEqual(2);
});

test('infection: a destroyed house releases 4 walkers', () => {
  freshGame();
  const h = placeBuilding('house', ...findSpot('house'), true);
  const n0 = Z.n;
  bDestroy(h);
  expect([Z.n - n0, G.infected]).toEqual([4, 4]);
});

test('soldiers: 4 rangers kill 6 walkers', () => {
  freshGame();
  for (let k = 0; k < 6; k++) zSpawn(0, ...freeNear(-2 + k * 0.8, 16), true);
  expect(runSim(20, () => G.kills >= 6)).toBe(true);
});

test('barracks: trains a ranger in 6 s; population caps at 10', () => {
  freshGame();
  const br = placeBuilding('barracks', ...findSpot('barracks'), true);
  const g0 = G.gold;
  expect(command({ t: 'train', id: br.id, unit: 'ranger' })).toBe('');
  expect(G.gold).toBe(g0 - 40);
  runSim(6.5);
  expect(SOL.filter((u) => u.alive).length).toBe(5);
  for (let k = 0; k < 5; k++) command({ t: 'train', id: br.id, unit: 'ranger' });
  expect(command({ t: 'train', id: br.id, unit: 'ranger' })).not.toBe('');
  expect(popUsed()).toBe(10);
});

test('defeat: losing the command centre ends the game', () => {
  freshGame();
  expect(command({ t: 'demolish', id: BLD[0].id })).not.toBe('');
  bDestroy(BLD[0]);
  expect([G.over, G.won]).toEqual([true, false]);
});
