// Win and loss by faction (sim/outcome.ts): the player is out when their last command centre falls, the horde when its
// waves are spent; a quiet removal decides nothing, and a faction's buildings count only for it.
import { beforeEach, expect, test } from 'vitest';
import { BLD, type Building, bDestroy, placeBuilding } from '../buildings/buildings.ts';
import { FACTION } from '../data/factions.ts';
import { ZTYPE } from '../data/zombies.ts';
import { freeNearFp, freshGame } from '../dev/test-fixtures.ts';
import { fDist } from '../world/flow.ts';
import { cellIdx } from '../world/grid.ts';
import { Z, zSpawn } from '../zombies/zombies.ts';
import { HUMAN } from './faction.ts';
import { G } from './game-state.ts';
import { outcomeStep } from './outcome.ts';

beforeEach(() => freshGame(true));

const home = (): Building => BLD.find((b) => b.alive && b.def.key === 'cc') as Building;
const ccNear = (f?: (typeof FACTION)[keyof typeof FACTION]): Building =>
  placeBuilding('cc', ...freeNearFp('cc', G.campX + 20, G.campZ), true, f);

test("the player's last command centre falling loses the game", () => {
  const first = home();
  bDestroy(ccNear());
  expect(G.over).toBe(false);
  bDestroy(first);
  expect(G.over).toBe(true);
  expect(G.won).toBe(false);
  expect(G.out[HUMAN]).toBe(true);
});

test('a quiet removal and a command centre of another faction decide nothing', () => {
  bDestroy(ccNear(FACTION.neutral));
  expect(G.out[FACTION.neutral]).toBe(false);
  bDestroy(home(), true);
  expect(G.over).toBe(false);
});

test('spent waves put the horde out and win the game', () => {
  outcomeStep();
  expect(G.over).toBe(false);
  G.finalSpawned = true;
  G.bossDead = true;
  outcomeStep();
  expect(G.out[FACTION.horde]).toBe(true);
  expect(G.over).toBe(true);
  expect(G.won).toBe(true);
});

test('a wave zombie in a pocket no way leads out of does not hold the win up', () => {
  const [x, z] = freeNearFp('cc', G.campX + 20, G.campZ);
  const i = zSpawn(ZTYPE.walker, x, z, true);
  Z.wave[i] = 1;
  G.finalSpawned = true;
  G.bossDead = true;
  outcomeStep();
  expect(G.over).toBe(false);
  expect(G.waveLeft).toBe(1);
  fDist[cellIdx(x, z)] = Number.POSITIVE_INFINITY;
  outcomeStep();
  expect(G.won).toBe(true);
});
