// Trials: a win at the highest trial unlocked (normal difficulty or harder) unlocks the next; a trial game has
// tougher zombies, more shards and higher drops, and even a pure game brings its trial.
import { afterEach, expect, test } from 'vitest';
import { LOOT, LOOT_SRC } from '../data/loot.ts';
import { TRIAL_RULE_KEYS, TRIAL_RULES, TRIALS } from '../data/trials.ts';
import { ZT, ZTYPE } from '../data/zombies.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { lootLevel } from '../gear/loot.ts';
import { command } from '../sim/commands.ts';
import { G, ruleOn, sight } from '../sim/game-state.ts';
import { eliteCount } from '../weather/night.ts';
import { waveHp } from '../zombies/wave-growth.ts';
import { Z, zSpawn } from '../zombies/zombies.ts';
import { legacy, legacyCmd, pureRun, runEnd, settleRun, trialPick } from './legacy.ts';
import { runShards } from './legacy-gear.ts';

const rec = (trial: number): void => {
  legacy.value = { v: 1, shards: 0, vault: [], tree: {}, trial, codex: [], paid: [], ach: [] };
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
  expect(command({ t: 'legacy', gear: null, tree: {}, trial: TRIALS.max + 1 })).toBe('badTrial');
});

test('a trial game: zombie hp, shards and drop levels grow with the level', () => {
  freshGame();
  G.wave = 3;
  const shards = runShards(false);
  const lv = lootLevel(LOOT_SRC.walker);
  G.trial = 4;
  const i = zSpawn(ZTYPE.walker, 30, 30, true);
  expect(Z.mhp[i]).toBeCloseTo(ZT[ZTYPE.walker].hp * waveHp(G.wave) * (1 + TRIALS.hp * 4));
  expect(runShards(false)).toBe(Math.round(shards * (1 + TRIALS.shards * 4)));
  expect(lootLevel(LOOT_SRC.walker)).toBe(lv + 4);
  G.wave = 9;
  expect(lootLevel(LOOT_SRC.king)).toBe(TRIALS.lvCap);
  expect(TRIALS.lvCap).toBeGreaterThan(LOOT.lvMax);
});

test('trial rules hold from their level on: darker nights, more elites, shorter gaps, a tougher boss', () => {
  freshGame();
  G.night = true;
  const sight0 = sight();
  const elites0 = eliteCount(8);
  const boss0 = Z.mhp[zSpawn(ZTYPE.boss, 40, 40, true)];
  G.trial = TRIAL_RULES.dark.at;
  expect(ruleOn('dark')).toBe(true);
  expect(ruleOn('king')).toBe(false);
  expect(sight()).toBeCloseTo(sight0 * TRIAL_RULES.dark.mul);
  G.trial = TRIALS.max;
  for (const k of TRIAL_RULE_KEYS) expect(ruleOn(k)).toBe(true);
  expect(eliteCount(8)).toBe(Math.round((elites0 / G.diff) * G.diff * TRIAL_RULES.elites.mul));
  const boss = Z.mhp[zSpawn(ZTYPE.boss, 44, 40, true)];
  expect(boss).toBeCloseTo(boss0 * TRIAL_RULES.king.mul * (1 + TRIALS.hp * TRIALS.max));
});
