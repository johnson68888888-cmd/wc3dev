// Command refusals: every command names why it was refused and changes nothing (UI messages show these reasons).

import { expect, test } from 'vitest';
import { BLD, placeBuilding } from '../buildings/buildings.ts';
import { trainStep } from '../buildings/train.ts';
import { BDEF } from '../data/buildings.ts';
import { WAVES } from '../data/game.ts';
import { UDEF } from '../data/units.ts';
import { ZTYPE } from '../data/zombies.ts';
import { completeStudy, findSpot, freshGame } from '../dev/test-fixtures.ts';
import { popUsed, SOL } from '../units/units.ts';
import { CELL, cellX, cellZ, gBlock, NN } from '../world/grid.ts';
import { zIndex, zSpawn } from '../zombies/zombies.ts';
import { type Cmd, command } from './commands.ts';
import { HUMAN } from './faction.ts';
import { G, wallet } from './game-state.ts';

/** Runs c and checks it changed no resources. */
function refused(c: Cmd): string {
  const [g, w] = [wallet(HUMAN).gold, wallet(HUMAN).wood];
  const why = command(c);
  expect([wallet(HUMAN).gold, wallet(HUMAN).wood]).toEqual([g, w]);
  return why;
}

test('build: off the map, on trees, on a building, on a zombie, without money', () => {
  freshGame();
  expect(refused({ t: 'build', key: 'wall', x: 999, z: 0 })).toBe('offMap');
  let tree = 0;
  while (tree < NN && gBlock[tree] !== CELL.tree) tree++;
  expect(refused({ t: 'build', key: 'wall', x: cellX(tree), z: cellZ(tree) })).toBe('tree');
  expect(refused({ t: 'build', key: 'wall', x: 0, z: 0 })).toBe('occupied');
  const [x, z] = findSpot('house');
  zSpawn(ZTYPE.walker, x, z, false);
  zIndex();
  expect(refused({ t: 'build', key: 'house', x, z })).toBe('zombieNear');
  const [tx, tz] = findSpot('tower');
  wallet(HUMAN).gold = 0;
  wallet(HUMAN).wood = 0;
  expect(refused({ t: 'build', key: 'tower', x: tx, z: tz })).toBe('noRes');
});

test('demolish, rally, upgrade: only where they apply', () => {
  freshGame();
  const cc = BLD[0].id;
  expect(refused({ t: 'demolish', id: cc })).toBe('cantDemolish');
  const tw = placeBuilding('tower', ...findSpot('tower'), true);
  expect(refused({ t: 'rally', id: tw.id, x: 5, z: 5 })).toBe('cantRally');
  placeBuilding('barracks', ...findSpot('barracks'), true);
  command({ t: 'upgrade', id: tw.id });
  completeStudy('tower');
  command({ t: 'upgrade', id: tw.id });
  completeStudy('tower');
  expect(refused({ t: 'upgrade', id: tw.id })).toBe('cantUpgrade');
  const house = placeBuilding('house', ...findSpot('house'), true);
  expect(command({ t: 'upgrade', id: house.id })).toBe('');
  completeStudy('house');
  expect(refused({ t: 'upgrade', id: house.id })).toBe('cantUpgrade');
  command({ t: 'demolish', id: tw.id });
  expect(refused({ t: 'demolish', id: tw.id })).toBe('cantDemolish');
});

test('train: barracks only, queue limit, population cap', () => {
  freshGame();
  const tw = placeBuilding('tower', ...findSpot('tower'), true);
  expect(refused({ t: 'train', id: tw.id, unit: 'ranger' })).toBe('cantTrain');
  const br = placeBuilding('barracks', ...findSpot('barracks'), true);
  G.popCap[HUMAN] = 99;
  for (let k = 0; k < 6; k++) expect(command({ t: 'train', id: br.id, unit: 'ranger' })).toBe('');
  expect(refused({ t: 'train', id: br.id, unit: 'ranger' })).toBe('queueFull');
  br.queue.length = 0;
  G.popCap[HUMAN] = 4;
  expect(refused({ t: 'train', id: br.id, unit: 'ranger' })).toBe('popCap');
});

test('order, repair, call wave: nothing to act on', () => {
  freshGame(true);
  expect(refused({ t: 'order', kind: 'attack', ids: SOL.map((s) => s.id), x: 5, z: 5 })).toBe('noSoldier');
  expect(refused({ t: 'repair', ids: [] })).toBe('noRepair');
  expect(refused({ t: 'repair', ids: [BLD[0].id] })).toBe('cantRepair');
  G.wave = WAVES;
  expect(refused({ t: 'callWave' })).toBe('noWaves');
});

test('cancelTrain: refunds the exact cost, pop is freed, the new head starts its clock', () => {
  freshGame();
  const br = placeBuilding('barracks', ...findSpot('barracks'), true);
  placeBuilding('tower', ...findSpot('tower'), true);
  const [a, b] = BDEF.barracks.trains;
  G.popCap[HUMAN] = 99;
  wallet(HUMAN).gold = 1000;
  wallet(HUMAN).wood = 1000;
  for (const u of [a, b, a]) expect(command({ t: 'train', id: br.id, unit: u })).toBe('');
  const spent = [1000 - wallet(HUMAN).gold, 1000 - wallet(HUMAN).wood];
  expect(spent).toEqual([UDEF[a].gold * 2 + UDEF[b].gold, UDEF[a].wood * 2 + UDEF[b].wood]);
  trainStep(UDEF[a].bt / 2);
  expect(br.qt).toBeGreaterThan(0);
  const pop = popUsed(HUMAN);
  // slot 1: the head keeps its progress
  const qt = br.qt;
  expect(command({ t: 'cancelTrain', id: br.id, index: 1 })).toBe('');
  expect([wallet(HUMAN).gold, wallet(HUMAN).wood]).toEqual([1000 - UDEF[a].gold * 2, 1000 - UDEF[a].wood * 2]);
  expect(br.queue).toEqual([a, a]);
  expect([br.qt, popUsed(HUMAN)]).toEqual([qt, pop - UDEF[b].pop]);
  // slot 0: refund, clock restarts for the next unit
  expect(command({ t: 'cancelTrain', id: br.id, index: 0 })).toBe('');
  expect([wallet(HUMAN).gold, wallet(HUMAN).wood]).toEqual([1000 - UDEF[a].gold, 1000 - UDEF[a].wood]);
  expect([br.queue, br.qt]).toEqual([[a], 0]);
  trainStep(UDEF[a].bt - 0.1);
  expect(br.queue).toEqual([a]);
  trainStep(0.2);
  expect(br.queue).toEqual([]);
  expect(refused({ t: 'cancelTrain', id: br.id, index: 0 })).toBe('cantCancel');
});
