// AI-run shooters focus fire: the zombie that dies soonest for its harm, not simply the nearest.
import { expect, test } from 'vitest';
import { ZTYPE } from '../data/zombies.ts';
import { freshGame, openGround, runSim } from '../dev/test-fixtures.ts';
import { Z, zIndex, zSpawn } from '../zombies/zombies.ts';
import { uSpawn } from './units.ts';

test.each([
  [true, 'far'],
  [false, 'near'],
] as const)('an AI-run ranger (%s) aims at the %s zombie', (ai, want) => {
  freshGame(true);
  openGround(30, 30, 24);
  const s = uSpawn('ranger', 30, 30);
  s.ai = ai;
  // A tough fat zombie close by and a weak walker further out, both in range.
  const near = zSpawn(ZTYPE.fat, 34, 30);
  const far = zSpawn(ZTYPE.walker, 39, 30);
  Z.hp[near] = Z.mhp[near] = 1e5;
  Z.hp[far] = 50;
  const id = { near: Z.id[near], far: Z.id[far] }[want];
  zIndex();
  runSim(0.1);
  expect(s.tid).toBe(id);
});
