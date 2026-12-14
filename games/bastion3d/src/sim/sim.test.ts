// The whole sim runs in Node: a short game from a seed, driven only by commands.
import { expect, test } from 'vitest';
import { BLD } from '../buildings/buildings.ts';
import { stateHash } from '../save/state-hash.ts';
import { SOL } from '../units/units.ts';
import { Z } from '../zombies/zombies.ts';
import { command } from './commands.ts';
import { EV } from './events.ts';
import { newGame } from './game.ts';
import { G } from './game-state.ts';
import { SIM_HZ, simStep } from './sim.ts';

function play(seed: number, steps: number): string {
  newGame(1, seed);
  for (let i = 0; i < steps; i++) {
    if (i === 0) expect(command({ t: 'build', key: 'tower', x: 7, z: 7 })).toBe('');
    if (i === 30) expect(command({ t: 'callWave' })).toBe('');
    simStep(1 / SIM_HZ);
    EV.clear();
  }
  return stateHash();
}

test('a seeded game runs headless and is deterministic', () => {
  const a = play(3, 1800);
  expect(G.wave).toBe(1);
  expect(BLD.some((b) => b.def.key === 'tower' && b.done)).toBe(true);
  expect(Z.n).toBeGreaterThan(0);
  expect(SOL.length).toBe(4);
  expect(play(3, 1800)).toBe(a);
  expect(play(4, 1800)).not.toBe(a);
});
