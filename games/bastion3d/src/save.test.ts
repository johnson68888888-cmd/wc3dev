// Save / load: a loaded game continues step for step like the original (same full snapshot), and survives cloning.

import { expect, test } from 'vitest';
import { placeBuilding } from './buildings.ts';
import { command } from './commands.ts';
import { ZTYPE } from './data/zombies.ts';
import { EV } from './events.ts';
import { newGame } from './game.ts';
import { G } from './game-state.ts';
import { P } from './projectiles.ts';
import { loadGame, type Save, saveGame } from './save.ts';
import { SIM_HZ, simStep } from './sim.ts';
import { stateHash } from './state-hash.ts';
import { SOL, uSpawn } from './units.ts';
import { type ZType, zSpawn } from './zombies.ts';

/** step number at `t` seconds of game time */
const at = (t: number): number => t * SIM_HZ;
const SAVE_AT = at(25);
const END = at(40);

/** The scripted player and spawns at step `step`. */
function script(step: number): void {
  if (step === 0) {
    command({ t: 'build', key: 'tower', x: 7, z: 7 });
    command({ t: 'order', kind: 'attack', ids: SOL.map((s) => s.id), x: 14, z: -10 });
    for (let k = 0; k < 12; k++) zSpawn(ZTYPE.walker, 18 + k * 0.7, 12, true);
  }
  if (step === at(15)) command({ t: 'callWave' });
  // shots in flight at save
  if (step === at(24)) for (let k = 0; k < 10; k++) zSpawn((k % 3) as ZType, 20 + k * 0.5, 8, true);
}

/** Runs the scripted game to `end`; calls `save` once, at the first step from SAVE_AT with a shot in flight. */
function stepTo(end: number, save?: (s: Save) => void): void {
  let onSave = save;
  while (G.step < end) {
    script(G.step);
    simStep(1 / SIM_HZ);
    EV.clear();
    if (onSave && G.step >= SAVE_AT && P.n) {
      onSave(saveGame());
      onSave = undefined;
    }
  }
}

test('a loaded save continues exactly like the uninterrupted game', () => {
  let save: Save | undefined;
  let hashAtSave = '';
  newGame(1, 5);
  stepTo(END, (s) => {
    save = s;
    hashAtSave = stateHash();
  });
  const uninterrupted = saveGame();
  const s = save as Save;
  expect(s.g.spawnQ.length).toBeGreaterThan(0);
  expect(s.projs.n).toBeGreaterThan(0);

  newGame(2, 99); // a different game in between: other layout, flow field, soldier ids
  placeBuilding('tower', -9, -9, true);
  for (let k = 0; k < 3; k++) uSpawn('sniper', k, 3);
  for (let i = 0; i < at(5); i++) simStep(1 / SIM_HZ);
  EV.clear();
  loadGame(structuredClone(s));
  expect(stateHash()).toBe(hashAtSave);
  expect(P.n).toBe(s.projs.n);
  stepTo(END);
  expect(saveGame()).toEqual(uninterrupted); // every saved field, not just the hashed ones
});

test('a save keeps the command history and rejects other versions', () => {
  newGame(1, 5);
  stepTo(SAVE_AT);
  const s = saveGame();
  expect(s.log.map((r) => r.cmd.t)).toEqual(['build', 'order', 'callWave']);
  expect(() => loadGame({ ...s, v: s.v + 1 })).toThrow(/version/);
});

test('a new game after playing equals a new game in a fresh process (no leaks across restarts)', () => {
  newGame(1, 7);
  const fresh = saveGame();
  newGame(1, 5);
  stepTo(END);
  newGame(1, 7);
  expect(saveGame()).toEqual(fresh);
});
