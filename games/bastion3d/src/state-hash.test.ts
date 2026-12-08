// stateHash covers every sim column: states differing only in a zombie's burn time hash differently.
import { beforeEach, expect, test } from 'vitest';
import { BURN } from './data/status.ts';
import { ZTYPE } from './data/zombies.ts';
import { newGame } from './game.ts';
import { stateHash } from './state-hash.ts';
import { freshGame } from './test-fixtures.ts';
import { Z, zSpawn } from './zombies.ts';

beforeEach(() => {
  newGame(1, 5);
  freshGame(true);
});

test('Z.burn changes the state hash', () => {
  const i = zSpawn(ZTYPE.walker, 0, 0);
  const before = stateHash();
  Z.burn[i] = BURN.dur;
  expect(stateHash()).not.toBe(before);
  Z.burn[i] = 0;
  expect(stateHash()).toBe(before);
});
