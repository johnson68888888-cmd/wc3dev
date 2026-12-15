// The player log alone reproduces both tactical decisions and nest orders, including across an active save.
import { expect, test } from 'vitest';
import { BOSS } from '../boss/boss-state.ts';
import { HORDE } from '../data/ai.ts';
import { WAVE_DEF } from '../data/game.ts';
import { ZTYPE } from '../data/zombies.ts';
import { runSim } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { CMD, command } from '../sim/commands.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { replayGame } from '../sim/sim.ts';
import { SQUADS } from '../zombies/squads.ts';
import { horde } from './horde-state.ts';

function resumeAndReplay(seconds: number) {
  const save = saveGame();
  const mid = stateHash();
  runSim(seconds);
  const hash = stateHash();
  const end = G.step;
  replayGame(G.diff, 7, [...CMD.log], end);
  expect(stateHash()).toBe(hash);
  loadGame(save);
  expect(stateHash()).toBe(mid);
  runSim(seconds);
  expect(stateHash()).toBe(hash);
}

test('nightmare replay through warning, gathering, departure and wave start', () => {
  newGame(HORDE.fullFrom, 7);
  expect(command({ t: 'deputy', on: true, level: 3, keep: 0 })).toBe('');
  expect(command({ t: 'heroPilot', on: true })).toBe('');
  runSim(G.nextWave - WAVE_DEF.warnBefore + 1);
  expect(
    horde()
      ?.sq.slice(SQUADS)
      .some((s) => s.hold && s.t >= 0),
  ).toBe(true);
  resumeAndReplay(WAVE_DEF.warnBefore);
  expect(
    horde()
      ?.sq.slice(SQUADS)
      .every((s) => !s.hold),
  ).toBe(true);
}, 30000);

test('hard replay through a King attack', () => {
  newGame(HORDE.autoFrom, 7);
  expect(command({ t: 'cheat', op: { k: 'spawnZ', type: ZTYPE.boss, n: 1 } })).toBe('');
  expect(runSim(30, () => BOSS.act === 'attack')).toBe(true);
  resumeAndReplay(5);
});
