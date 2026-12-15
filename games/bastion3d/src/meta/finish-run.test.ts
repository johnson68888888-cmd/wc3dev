// @vitest-environment happy-dom
// Exactly half the simulated steps still counts as a player run.
import { h, render } from 'preact';
import { expect, test } from 'vitest';
import { delegatedRun } from '../ai/control-state.ts';
import { bestScore, PREFS } from '../app/prefs.ts';
import { freshGame, runSim } from '../dev/test-fixtures.ts';
import { RunTable } from '../hud/run-table.tsx';
import { endScore } from '../hud/state.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { finishRun } from './finish-run.ts';
import { legacy } from './legacy.ts';
import { runShards } from './legacy-gear.ts';

test.each([1, 2])('full control for %i seconds, then one second manual', (seconds) => {
  freshGame();
  PREFS.best = {};
  legacy.value = { v: 1, shards: 0, vault: [], tree: {}, trial: 0, codex: [], paid: [], ach: [] };
  command({ t: 'deputy', level: 4 });
  runSim(seconds, () => G.time >= seconds);
  command({ t: 'deputy', on: false });
  runSim(1);
  expect(delegatedRun()).toBe(seconds > 1);
  finishRun(true);
  expect(legacy.value.shards).toBe(runShards(true));
  expect(legacy.value.ach.includes('firstWin')).toBe(seconds === 1);
  const root = document.createElement('div');
  render(h(RunTable, null), root);
  expect(root.textContent.includes('托管')).toBe(seconds > 1);
  render(null, root);
  expect(endScore.value?.fresh).toBe(seconds === 1);
  expect(bestScore(G.map, G.diff)).toBe(seconds === 1 ? endScore.value?.score : -1);
});
