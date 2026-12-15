// Melee and obstacles: a zombie and a melee unit on opposite sides of a building must not push at it for good, nor at
// trees.
import { beforeEach, expect, test } from 'vitest';
import { placeBuilding } from '../buildings/buildings.ts';
import { ZTYPE } from '../data/zombies.ts';
import { dummy, freshGame, openGround, runSim } from '../dev/test-fixtures.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import type { ZombieId } from '../sim/ids.ts';
import { computeFlow } from '../world/flow.ts';
import { CELL, cellIdx, gBlock } from '../world/grid.ts';
import { Z } from '../zombies/zombies.ts';
import { meleeNearest } from './melee.ts';
import { uSpawn } from './units.ts';

const X = (): number => G.campX + 24.5;
const ZZ = (): number => G.campZ + 0.5;

beforeEach(() => {
  freshGame(true);
  openGround(X(), ZZ(), 12);
  computeFlow();
});

test('a zombie with a building between it and its target hits the building', () => {
  const b = placeBuilding('saw', X(), ZZ(), true);
  const s = uSpawn('guardsman', X(), ZZ() - 2.4);
  s.hp = 1e6;
  dummy(X(), ZZ() + 2.2);
  expect(runSim(6, () => b.hp < b.mhp)).toBe(true);
});

test('a melee unit ordered onto a zombie behind a building walks round and hits it', () => {
  const b = placeBuilding('saw', X(), ZZ(), true);
  b.hp = b.mhp = 1e6;
  const s = uSpawn('guardsman', X(), ZZ() - 2.4);
  s.hp = 1e6;
  const i = dummy(X(), ZZ() + 2.2);
  expect(command({ t: 'attack', ids: [s.id], zid: Z.id[i] as ZombieId })).toBe('');
  expect(runSim(15, () => Z.hp[i] < Z.mhp[i])).toBe(true);
});

test('melee units do not pick a zombie behind trees; a clear one is picked', () => {
  const s = uSpawn('guardsman', X(), ZZ());
  for (let d = -6; d <= 6; d++) gBlock[cellIdx(X() + d, ZZ() + 2)] = CELL.tree;
  dummy(X(), ZZ() + 4, ZTYPE.walker);
  expect(meleeNearest(s, 7)).toBe(-1);
  const open = dummy(X(), ZZ() - 4, ZTYPE.walker);
  expect(meleeNearest(s, 7)).toBe(open);
});
