// Hero delegation leaves ordinary games unchanged and recomputes its orders on replay.
// Save 90 includes the rolling resource ledger in the simulation hash.
import { expect, test } from 'vitest';
import { BLD } from '../buildings/buildings.ts';
import { findSpot } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { CMD, command } from '../sim/commands.ts';
import { EV } from '../sim/events.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { replayGame, SIM_HZ, simStep } from '../sim/sim.ts';
import { heroPilot } from './control-state.ts';

test('ordinary game keeps its state hash', () => {
  replayGame(1, 5, [], 500);
  expect(stateHash()).toBe('2b5d2d0f');
});

function until(step: number): void {
  while (G.step < step) {
    simStep(1 / SIM_HZ);
    EV.clear();
  }
}

test('mid-trip save and player-only replay restore decisions, ownership and the choice option', () => {
  newGame(1, 5);
  const off = stateHash();
  command({ t: 'heroPilot', choose: false });
  expect(stateHash()).not.toBe(off);
  command({ t: 'heroPilot', choose: true });
  expect(stateHash()).toBe(off);
  const [x, z] = findSpot('altar');
  expect(command({ t: 'build', key: 'altar', x, z })).toBe('');
  command({ t: 'heroPilot', on: true });
  until(8 * SIM_HZ);
  const altar = BLD.find((b) => b.def.key === 'altar');
  if (!altar) throw Error('missing altar');
  expect(command({ t: 'train', id: altar.id, unit: 'hero' })).toBe('');
  until(20 * SIM_HZ);
  expect(heroPilot().camp).toBeGreaterThanOrEqual(0);
  command({ t: 'heroPilot', choose: false });
  const save = saveGame();
  const mid = stateHash();
  const end = (G.rules.firstWave + G.rules.waveGap) * SIM_HZ;
  command({ t: 'heroPilot', choose: true });
  until(end);
  const hash = stateHash();
  const log = [...CMD.log];
  expect(log.every((r) => r.cmd.t === 'build' || r.cmd.t === 'train' || r.cmd.t === 'heroPilot')).toBe(true);
  newGame(2, 9);
  loadGame(save);
  expect(heroPilot().choose).toBe(false);
  expect(stateHash()).toBe(mid);
  command({ t: 'heroPilot', choose: true });
  until(end);
  expect(stateHash()).toBe(hash);
  replayGame(1, 5, log, end);
  expect(stateHash()).toBe(hash);
}, 30000);
