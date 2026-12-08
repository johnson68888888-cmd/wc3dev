// Trials: a win at the highest trial unlocked (normal difficulty or harder) unlocks the next; a trial game has
// tougher zombies, more shards and higher drops, and even a pure game brings its trial.
import { afterEach, expect, test } from 'vitest';
import { command } from './commands.ts';
import { LOOT, LOOT_SRC } from './data/loot.ts';
import { TRIALS } from './data/trials.ts';
import { ZT, ZTYPE } from './data/zombies.ts';
import { G } from './game-state.ts';
import { legacy, legacyCmd, pureRun, runEnd, settleRun, trialPick } from './legacy.ts';
import { runShards } from './legacy-gear.ts';
import { lootLevel } from './loot.ts';
import { freshGame } from './test-fixtures.ts';
import { Z, zSpawn } from './zombies.ts';

const rec = (trial: number): void => {
  legacy.value = { v: 1, shards: 0, vault: [], tree: {}, trial, codex: [], paid: [] };
};
afterEach(() => {
  trialPick.value = 0;
  pureRun.value = false;
});

test('a win at the top trial unlocks the next, up to max; easy wins and lower trials do not', () => {
  freshGame();
  rec(0);
  G.diff = TRIALS.fromDiff;
  settleRun(true);
  expect(legacy.value.trial).toBe(1);
  expect(runEnd.value?.unlocked).toBe(1);
  settleRun(true); // G.trial 0 is below the top now
  expect(legacy.value.trial).toBe(1);
  G.diff = TRIALS.fromDiff / 2;
  G.trial = 1;
  settleRun(true);
  expect(legacy.value.trial).toBe(1);
  rec(TRIALS.max);
  G.diff = TRIALS.fromDiff;
  G.trial = TRIALS.max;
  settleRun(true);
  expect(legacy.value.trial).toBe(TRIALS.max);
});

test('the start command brings the picked trial (capped at the unlocked one), even in a pure game', () => {
  freshGame();
  rec(2);
  trialPick.value = 5;
  pureRun.value = true;
  const start = legacyCmd();
  expect(start).toEqual({ t: 'legacy', gear: null, tree: {}, trial: 2 });
  expect(command(start as NonNullable<typeof start>)).toBe('');
  expect(G.trial).toBe(2);
  freshGame();
  expect(command({ t: 'legacy', gear: null, tree: {}, trial: TRIALS.max + 1 })).toBe('试炼等级无效');
});

test('a trial game: zombie hp, shards and drop levels grow with the level', () => {
  freshGame();
  G.wave = 3;
  const shards = runShards(false);
  const lv = lootLevel(LOOT_SRC.walker);
  G.trial = 4;
  const i = zSpawn(ZTYPE.walker, 30, 30, true);
  expect(Z.mhp[i]).toBeCloseTo(ZT[ZTYPE.walker].hp * (1 + TRIALS.hp * 4));
  expect(runShards(false)).toBe(Math.round(shards * (1 + TRIALS.shards * 4)));
  expect(lootLevel(LOOT_SRC.walker)).toBe(lv + 4);
  G.wave = 9;
  expect(lootLevel(LOOT_SRC.king)).toBe(TRIALS.lvCap);
  expect(TRIALS.lvCap).toBeGreaterThan(LOOT.lvMax);
});
