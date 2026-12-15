// The full horde faction stays deterministic: with nests, rot ground and soldiers attacking a nest, a replay of the
// player's log and a game loaded mid-way end on the same state as the original.
import { expect, test } from 'vitest';
import { FACTION } from '../data/factions.ts';
import { loadGame, type Save, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { CMD, command } from '../sim/commands.ts';
import { EV } from '../sim/events.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { replayGame, SIM_HZ, simStep } from '../sim/sim.ts';
import { SOL } from '../units/units.ts';
import { BLD } from './buildings.ts';

const DIFF = 2.2;
const SEED = 5;
const STEPS = 1500;
const SAVE_AT = 400;

/** A nightmare game: every soldier attack-moves on the nearest nest; `save` gets a snapshot mid-way. */
function play(onSave?: (s: Save, hash: string) => void): void {
  newGame(DIFF, SEED);
  const nest = BLD.find((b) => b.alive && b.f === FACTION.horde && b.def.key === 'nest');
  expect(nest).toBeDefined();
  const ids = SOL.filter((s) => s.alive).map((s) => s.id);
  if (nest) expect(command({ t: 'order', kind: 'attack', ids, x: nest.x, z: nest.z })).toBe('');
  for (let i = 0; i < STEPS; i++) {
    if (i === SAVE_AT) {
      command({ t: 'cheat', op: { k: 'gold', n: 10 } });
      onSave?.(saveGame(), stateHash());
    }
    simStep(1 / SIM_HZ);
    EV.clear();
  }
}

test('with nests and rot, a replay of the player log ends on the same state hash', () => {
  play();
  const hash = stateHash();
  replayGame(DIFF, SEED, [...CMD.log], STEPS);
  expect(stateHash()).toBe(hash);
});

test('a save taken mid-way continues exactly like the uninterrupted game', () => {
  let save: Save | undefined;
  let saved = '';
  play((s, h) => {
    save = s;
    saved = h;
  });
  const end = stateHash();
  newGame(1, 9);
  loadGame(save as Save);
  expect(stateHash()).toBe(saved);
  for (let i = SAVE_AT; i < STEPS; i++) {
    simStep(1 / SIM_HZ);
    EV.clear();
  }
  expect(stateHash()).toBe(end);
  expect(G.time).toBeGreaterThan(0);
});
