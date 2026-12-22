// Replay the player's log in a seeded nightmare scenario with a grown pool, then load a save during research.

import { replayer } from '@wc3dev/core';
import { expect, test } from 'vitest';
import { BLD, placeBuilding } from '../buildings/buildings.ts';
import { HORDE } from '../data/ai.ts';
import { FACTION } from '../data/factions.ts';
import { RAISE, TROOPS } from '../data/horde-buildings.ts';
import { MUTATIONS } from '../data/mutations.ts';
import { ZTYPE } from '../data/zombies.ts';
import { findSpot, freeNearFp, runSim } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { CMD, command } from '../sim/commands.ts';
import { EV } from '../sim/events.ts';
import { newGame } from '../sim/game.ts';
import { G, wallet } from '../sim/game-state.ts';
import { SIM_HZ, simStep } from '../sim/sim.ts';
import { zSpawn } from '../zombies/zombies.ts';
import { horde } from './horde-state.ts';

function scenario(): void {
  newGame(HORDE.fullFrom, 3);
  const nest = BLD.find((b) => b.def.key === 'nest');
  if (!nest) throw Error('missing nest');
  placeBuilding('pool', ...freeNearFp('pool', nest.x + Math.sign(-nest.x) * 7, nest.z), true);
  zSpawn(ZTYPE.walker, BLD[0].x + 9, BLD[0].z);
  G.nextWave = RAISE.calm;
  wallet(FACTION.horde).essence = TROOPS.keep + MUTATIONS.hide.essence;
}

test('a nightmare replay reaches the same running research and a mid-job save resumes through completion', () => {
  scenario();
  const [x, z] = findSpot('tower');
  expect(command({ t: 'build', key: 'tower', x, z })).toBe('');
  expect(runSim(RAISE.calm / 2, () => !!horde()?.research.length)).toBe(true);
  const job = horde()?.research[0];
  if (!job) throw Error('missing job');
  runSim(MUTATIONS[job.key].time / 2);
  const saved = saveGame();
  const hash = stateHash();
  const log = [...CMD.log];
  expect(log.every((r) => r.cmd.t !== 'horde')).toBe(true);
  const feed = replayer(log);
  const steps = G.step;
  scenario();
  for (let i = 0; i < steps; i++) {
    feed(G.step, (cmd) => CMD.push(cmd));
    CMD.flush(G, G.step);
    simStep(1 / SIM_HZ);
    EV.clear();
  }
  expect(stateHash()).toBe(hash);
  expect(horde()?.research).toContainEqual(job);
  runSim(MUTATIONS[job.key].time / 2 + 1);
  expect(horde()?.mutations).toContain(job.key);
  const end = stateHash();
  newGame(1, 7);
  loadGame(saved);
  expect(stateHash()).toBe(hash);
  runSim(MUTATIONS[job.key].time / 2 + 1);
  expect(stateHash()).toBe(end);
});
