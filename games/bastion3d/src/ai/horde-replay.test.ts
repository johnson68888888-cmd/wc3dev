// The horde commander stays deterministic: its picks and charges aren't logged, yet a replay of the player's log and
// a game loaded mid-way (while a squad holds) end on the same state as the original.
import { expect, test } from 'vitest';
import type { BuildingKey } from '../data/buildings.ts';
import { FACTION } from '../data/factions.ts';
import { findSpot } from '../dev/test-fixtures.ts';
import { loadGame, type Save, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { CMD, command } from '../sim/commands.ts';
import { EV } from '../sim/events.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { replayGame, SIM_HZ, simStep } from '../sim/sim.ts';

const DIFF = 1.5;
const SEED = 7;
const STEPS = 2000;
const SAVE_AT = 450;
const BASE: BuildingKey[] = ['tower', 'house', 'tower'];

/** A hard game whose first wave is called at once; `save` gets a snapshot right after a player command. */
function play(onSave?: (s: Save, hash: string) => void): void {
  newGame(DIFF, SEED);
  expect(command({ t: 'cheat', op: { k: 'gold', n: 3000 } })).toBe('');
  expect(command({ t: 'cheat', op: { k: 'wood', n: 3000 } })).toBe('');
  for (const key of BASE) expect(command({ t: 'build', key, x: findSpot(key)[0], z: findSpot(key)[1] })).toBe('');
  expect(command({ t: 'callWave' })).toBe('');
  for (let i = 0; i < STEPS; i++) {
    if (i === SAVE_AT) {
      command({ t: 'cheat', op: { k: 'gold', n: 10 } });
      onSave?.(saveGame(), stateHash());
    }
    simStep(1 / SIM_HZ);
    EV.clear();
  }
}

test('with the commander acting, a replay of the player log ends on the same state hash', () => {
  play();
  expect(G.factions[FACTION.horde].mem.thinks).toBeGreaterThan(0);
  expect(G.factions[FACTION.horde].mem.lastAct).toBeGreaterThanOrEqual(0);
  const hash = stateHash();
  const log = [...CMD.log];
  expect(log.some((r) => r.cmd.t === 'horde')).toBe(false); // the commander's commands are never logged
  replayGame(DIFF, SEED, log, STEPS);
  expect(stateHash()).toBe(hash);
});

test('a save taken while squads hold continues exactly like the uninterrupted game', () => {
  let save: Save | undefined;
  let saved = '';
  let holding = false;
  play((s, h) => {
    save = s;
    saved = h;
    holding = G.factions[FACTION.horde].horde?.sq.some((q) => q.hold) ?? false;
  });
  expect(holding).toBe(true);
  const end = stateHash();
  newGame(1, 9);
  loadGame(save as Save);
  expect(stateHash()).toBe(saved);
  for (let i = SAVE_AT; i < STEPS; i++) {
    simStep(1 / SIM_HZ);
    EV.clear();
  }
  expect(stateHash()).toBe(end);
});
