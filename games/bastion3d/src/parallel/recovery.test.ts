// Recovery checkpoints share no mutable data with either running world.
import { expect, it } from 'vitest';
import { BATTLE_THREAD } from '../data/settings.ts';
import { lateSiege, lateStep } from '../dev/late-siege-fixture.ts';
import { stateHash } from '../save/state-hash.ts';
import { CMD, command } from '../sim/commands.ts';
import { EV } from '../sim/events.ts';
import { newGame } from '../sim/game.ts';
import { DEV, G } from '../sim/game-state.ts';
import { SIM_HZ, simStep } from '../sim/sim.ts';
import { SOL } from '../units/units.ts';
import { fellTree, TREE_FELLS, trees } from '../world/grid.ts';
import { followLog } from './authority.ts';
import { resumeCheckpoint } from './checkpoint.ts';
import type { RecoveryPoint } from './protocol.ts';
import { sendCheckpoint } from './recovery.ts';
import { CheckpointCadence } from './traffic.ts';

function transferPoint(): RecoveryPoint {
  let point: RecoveryPoint | undefined;
  const hash = stateHash();
  sendCheckpoint((snapshot, transfer) => {
    point = structuredClone(snapshot, { transfer });
    expect(transfer.every((a) => !a.byteLength)).toBe(true);
  });
  if (!point) throw Error('No checkpoint');
  expect(stateHash()).toBe(hash);
  return point;
}

it('refreshes at 30 simulation seconds or sooner under pressure with a minimum spacing', () => {
  const cadence = new CheckpointCadence();
  for (let i = 1; i < BATTLE_THREAD.checkpointSeconds * SIM_HZ; i++) expect(cadence.request()).toBe(false);
  expect(cadence.request()).toBe(true);
  cadence.cost = BATTLE_THREAD.checkpointWorkMs;
  for (let i = 1; i < BATTLE_THREAD.checkpointMinSteps; i++) expect(cadence.request()).toBe(false);
  expect(cadence.request()).toBe(true);
  expect(cadence.cost).toBe(0);
});

it('keeps both sides of a same-step log boundary, paths, god mode and unscheduled trees without drawing RNG', () => {
  newGame(1, 500);
  DEV.god = true;
  const ids = [SOL[0].id];
  expect(command({ t: 'order', kind: 'move', x: 10, z: 4, ids })).toBe('');
  const tree = trees.find((t) => !t.dead);
  if (!tree) throw Error('No live tree');
  fellTree(tree.c);
  EV.clear();
  const { save, god, logged } = transferPoint();
  expect(TREE_FELLS.fresh).toHaveLength(1);
  expect(save.log).toEqual([]);
  expect(logged).toBe(1);
  expect(command({ t: 'order', kind: 'move', x: 6, z: -5, queued: true, ids })).toBe('');
  for (let i = 0; i < 15; i++) simStep(1 / SIM_HZ);
  expect(command({ t: 'halt', kind: 'hold', ids })).toBe('');
  const full = structuredClone(CMD.log);
  const hash = stateHash();
  DEV.god = false;
  resumeCheckpoint(save, god, logged);
  expect(DEV.god).toBe(true);
  expect(TREE_FELLS.fresh).toHaveLength(1);
  followLog(15, full.slice(logged));
  expect(CMD.log).toEqual(full);
  expect(stateHash()).toBe(hash);
  DEV.god = false;
});

it('recovers a mixed siege without detaching live columns or changing the next 20 steps', { timeout: 30000 }, () => {
  lateSiege({ enemies: 10000, soldiers: 1200, district: 'mixed', rows: 3, five: true, counter: true, wide: true });
  for (let k = 0; k < 30; k++) lateStep();
  EV.clear();
  const { save, god, logged } = transferPoint();
  for (let k = 0; k < 20; k++) {
    simStep(1 / SIM_HZ);
    EV.clear();
  }
  const hash = stateHash();
  const end = G.step;
  const log = CMD.log.slice(logged);
  resumeCheckpoint(save, god, logged);
  followLog(end, log);
  expect(stateHash()).toBe(hash);
});
