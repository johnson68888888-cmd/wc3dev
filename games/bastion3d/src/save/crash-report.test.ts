// Crash report: fields from the live game, the last 50 commands, and replaying a report reaches the same hash.
import { expect, test } from 'vitest';
import { freshGame } from '../dev/test-fixtures.ts';
import { CMD, command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { replayGame, SIM_HZ, simStep } from '../sim/sim.ts';
import { buildCrashReport, type CrashReport, crashContext, REPORT_COMMANDS } from './crash-report.ts';
import { stateHash } from './state-hash.ts';

const src = (n: number) => ({
  build: 'abc',
  seed: 7,
  diff: 2,
  map: G.map,
  time: 1.5,
  step: 30,
  hash: 'h',
  log: Array.from({ length: n }, (_, i) => ({ step: i, cmd: { t: 'callWave' } as const })),
});

test('keeps the last 50 commands and says how many it dropped', () => {
  const r = buildCrashReport(src(REPORT_COMMANDS + 8));
  expect(r.commands).toHaveLength(REPORT_COMMANDS);
  expect(r.commands[0]?.step).toBe(8);
  expect(r.skipped).toBe(8);
  expect(buildCrashReport(src(3))).toMatchObject({
    skipped: 0,
    build: 'abc',
    seed: 7,
    difficulty: 2,
    time: 1.5,
    hash: 'h',
  });
});

test('the live report replays through replayGame to the same state hash', () => {
  newRun();
  const json = crashContext('test-build');
  const r = JSON.parse(json) as CrashReport;
  expect(r).toMatchObject({ build: 'test-build', seed: 11, difficulty: 1, hash: stateHash(), step: 200 });
  expect(r.map).toEqual(G.map);
  expect(r.time).toBeCloseTo(200 / SIM_HZ, 5);
  expect(r.skipped).toBe(0);
  expect(r.commands.length).toBeGreaterThan(0);
  const live = stateHash();
  replayGame(r.difficulty, r.seed, r.commands, r.step, r.map);
  expect(stateHash()).toBe(live);
});

function newRun(): void {
  freshGame();
  replayGame(1, 11, [], 0);
  CMD.clear();
  expect(command({ t: 'build', key: 'tower', x: 7, z: 7 })).toBe('');
  for (let i = 0; i < 200; i++) {
    if (i === 100) command({ t: 'callWave' });
    simStep(1 / SIM_HZ);
  }
}
