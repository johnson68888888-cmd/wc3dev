// Baseline hashes of the undelegated game, deterministic restart, and no-input survival at normal difficulty.
// Save 90 includes the rolling resource ledger in the simulation hash.
import { expect, test } from 'vitest';
import { BLD } from '../buildings/buildings.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { CMD, command } from '../sim/commands.ts';
import { EV } from '../sim/events.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { replayGame, SIM_HZ, simStep } from '../sim/sim.ts';
import { playerDeputy } from './control-state.ts';

function until(step: number): void {
  while (!G.over && G.step < step) {
    simStep(1 / SIM_HZ);
    EV.clear();
  }
}

test('off and L1 keep their state hashes', () => {
  for (const on of [false, true]) {
    newGame(1, 5);
    if (on) command({ t: 'deputy', on });
    until(2400);
    expect(stateHash()).toBe(on ? '74a61f64' : 'b166b2f6');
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

test.each([5, 17])(
  'normal seed %i, city and hero both delegated outlive the fifth wave',
  (seed) => {
    newGame(1, seed);
    command({ t: 'deputy', level: 3, on: true });
    command({ t: 'heroPilot', on: true, choose: true });
    until(20 * SIM_HZ);
    const altar = BLD.find((b) => b.def.key === 'altar' && b.done);
    if (!altar) throw Error('no altar');
    expect(command({ t: 'train', id: altar.id, unit: 'hero' })).toBe('');
    until(24000);
    expect(G.wave).toBeGreaterThan(5);
    expect(G.hero.level).toBeGreaterThan(5);
  },
  90000,
);

test.each([5, 17, 42])(
  'normal seed %i, L3 at least doubles unattended survival',
  (seed) => {
    let baseline = 0;
    for (const on of [false, true]) {
      newGame(1, seed);
      if (on) expect(command({ t: 'deputy', level: 3, on })).toBe('');
      until(24000);
      if (on) expect(G.time).toBeGreaterThan(2 * baseline);
      else {
        expect(G.over).toBe(true);
        baseline = G.time;
      }
    }
  },
  90000,
);
