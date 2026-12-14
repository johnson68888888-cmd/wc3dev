// The build deputy stays deterministic: its decisions aren't logged, yet a replay of the player's log and a game
// loaded mid-way (also between a player command and the next step) end on the same state as the original.
import { expect, test } from 'vitest';
import type { BuildingKey } from '../data/buildings.ts';
import { ZTYPE } from '../data/zombies.ts';
import { findSpot } from '../dev/test-fixtures.ts';
import { loadGame, type Save, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { CMD, command } from '../sim/commands.ts';
import { EV } from '../sim/events.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { replayGame, SIM_HZ, simStep } from '../sim/sim.ts';

const STEPS = 2400;
const SAVE_AT = 1100;
const ATTACK_AT = 500;
const BASE: BuildingKey[] = ['house', 'house', 'tower', 'saw'];

/** A game where zombies break into the base with the deputy on; `save` gets a snapshot right after a player command
 *  that comes just before a step. */
function play(onSave?: (s: Save, hash: string) => void): void {
  newGame(1, 5);
  expect(command({ t: 'deputy', on: true, keep: 0 })).toBe('');
  expect(command({ t: 'cheat', op: { k: 'gold', n: 3000 } })).toBe('');
  expect(command({ t: 'cheat', op: { k: 'wood', n: 3000 } })).toBe('');
  for (const key of BASE) expect(command({ t: 'build', key, x: findSpot(key)[0], z: findSpot(key)[1] })).toBe('');
  for (let i = 0; i < STEPS; i++) {
    if (i === ATTACK_AT) command({ t: 'cheat', op: { k: 'spawnZ', type: ZTYPE.walker, n: 60 } });
    if (i === SAVE_AT) {
      command({ t: 'deputy', keep: 1 });
      onSave?.(saveGame(), stateHash());
    }
    simStep(1 / SIM_HZ);
    EV.clear();
  }
}

test('with the deputy acting, a replay of the player log ends on the same state hash', () => {
  play();
  expect(G.factions[0].mem.lastAct).toBeGreaterThanOrEqual(0);
  const hash = stateHash();
  const log = [...CMD.log];
  expect(log.some((r) => r.cmd.t === 'repair')).toBe(false); // deputy repairs are never logged
  replayGame(1, 5, log, STEPS);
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
  newGame(2, 9);
  loadGame(save as Save);
  expect(stateHash()).toBe(saved);
  for (let i = SAVE_AT; i < STEPS; i++) {
    simStep(1 / SIM_HZ);
    EV.clear();
  }
  expect(stateHash()).toBe(end);
});
