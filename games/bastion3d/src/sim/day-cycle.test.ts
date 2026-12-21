// Sandbox clock boundaries, rule validation, match saves and deterministic playback.
import { expect, test } from 'vitest';
import { DEFAULT_MAP } from '../data/map.ts';
import { DEFAULT_RULES, firstWaveSeconds, normalizeRules } from '../data/rules.ts';
import { runSim } from '../dev/test-fixtures.ts';
import { createReplayPlayer, replayFile } from '../save/replay-play.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { nightStep } from '../weather/night.ts';
import { waveClock } from '../zombies/waves.ts';
import { newGame } from './game.ts';
import { G } from './game-state.ts';

const MAP = { ...DEFAULT_MAP, size: 'small', spawn: 'center' } as const;
const RULES = { ...DEFAULT_RULES, waves: 5, dayCycle: { day: 31, night: 39 }, horde: 'off' } as const;

function clockAt(time: number): void {
  G.time = time;
  waveClock();
  nightStep();
}

test('sandbox dusk triggers the wave and leaves exactly the chosen daylight between nights', () => {
  newGame(1, 42, MAP, RULES);
  expect(G.nextWave).toBe(31);
  clockAt(30.95);
  expect([G.wave, G.night]).toEqual([0, false]);
  clockAt(31);
  expect([G.wave, G.night, G.dawnAt, G.nextWave]).toEqual([1, true, 70, 101]);
  clockAt(69.95);
  expect(G.night).toBe(true);
  clockAt(70);
  expect(G.night).toBe(false);
  clockAt(100.95);
  expect([G.wave, G.night]).toEqual([1, false]);
  clockAt(101);
  expect([G.wave, G.night]).toEqual([2, true]);
});

test('sandbox final wave has a dawn, but no further waves', () => {
  newGame(1, 42, MAP, RULES);
  G.wave = 4;
  clockAt(31);
  expect([G.wave, G.night]).toEqual([5, true]);
  clockAt(70);
  clockAt(101);
  expect([G.wave, G.night]).toEqual([5, false]);
});

test('custom durations are validated without changing older campaign settings', () => {
  const r = normalizeRules({ ...RULES, dayCycle: { day: -1, night: 60 } });
  expect(r.dayCycle).toBeUndefined();
  expect(firstWaveSeconds(r)).toBe(DEFAULT_RULES.firstWave);
  expect(normalizeRules(RULES)).toEqual(RULES);
});

test('an active sandbox night survives a save and replays to the same hash through dawn', () => {
  newGame(1, 42, MAP, RULES);
  expect(runSim(33, () => G.wave === 1)).toBe(true);
  const save = saveGame();
  runSim(41);
  expect(G.night).toBe(false);
  const replay = replayFile();
  loadGame(save);
  expect(G.rules.dayCycle).toEqual(RULES.dayCycle);
  expect(G.night).toBe(true);
  runSim(41);
  expect(stateHash()).toBe(replay.hash);
  const player = createReplayPlayer(replay, 200);
  while (player.step()) {
    // Reproduce each tick from the original rules.
  }
  expect(player.desync()).toBe(false);
});
