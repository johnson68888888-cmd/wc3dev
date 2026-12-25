// Baseline hashes of the undelegated game, deterministic restart, and no-input survival at normal difficulty.
// Save 90 includes the rolling resource ledger in the simulation hash.
import { expect, test } from 'vitest';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { CMD, command } from '../sim/commands.ts';
import { newGame } from '../sim/game.ts';
import { replayGame } from '../sim/sim.ts';
import { playerDeputy } from './control-state.ts';

import { until } from './deputy-run-fixture.ts';

test('off and L1 keep their state hashes', () => {
  for (const on of [false, true]) {
    newGame(1, 5);
    if (on) command({ t: 'deputy', on });
    until(2400);
    expect(stateHash()).toBe(on ? '60b3614f' : '5cec1b8b');
  }
});

test('recommendations, construction and L3 site sampling replay and resume mid-search', () => {
  newGame(1, 5);
  expect(command({ t: 'deputy', level: 2, on: true })).toBe('');
  expect(command({ t: 'blueprint', op: 'recommend' })).toBe('');
  expect(command({ t: 'blueprint', op: 'accept' })).toBe('');
  until(51);
  expect(command({ t: 'deputy', level: 3, style: 'army', reserve: 200 })).toBe('');
  until(1711);
  expect(playerDeputy().cursor).toBeGreaterThan(0);
  const save = saveGame();
  const mid = stateHash();
  until(3800);
  const end = stateHash();
  replayGame(1, 5, [...CMD.log], 3800);
  expect(stateHash()).toBe(end);
  loadGame(save);
  expect(stateHash()).toBe(mid);
  until(3800);
  expect(stateHash()).toBe(end);
});
