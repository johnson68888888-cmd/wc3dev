// Allied settlements use their own economy, train their own soldiers and survive checkpoints.
import { expect, test } from 'vitest';
import { BLD, bDestroy } from '../buildings/buildings.ts';
import { ALLY_PLAN } from '../data/ally.ts';
import { FACTION } from '../data/factions.ts';
import { DEFAULT_MAP, LOBBY_DEFAULT_MAP } from '../data/map.ts';
import { DEFAULT_RULES } from '../data/rules.ts';
import { dummy, runSim } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { CMD, command } from '../sim/commands.ts';
import { canHit, HUMAN } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { G, wallet } from '../sim/game-state.ts';
import { replayGame } from '../sim/sim.ts';
import { SOL } from '../units/units.ts';
import { findRecommendedBase } from '../world/found-base.ts';
import { CAMP } from '../world/grid.ts';
import { visionUpdate } from '../world/vision.ts';
import { Z } from '../zombies/zombies.ts';
import { ALLY_BRAIN } from './ally.ts';
import { think } from './brain.ts';

const F = FACTION.ally;
const rules = { ...DEFAULT_RULES, allies: true };
/** Here the ally trains troops before the first wave. */
const OPEN = { ...DEFAULT_MAP, seed: 9 };
function start(map = DEFAULT_MAP) {
  newGame(1, 5, map, rules);
}
const troops = () => SOL.filter((s) => s.f === F && s.alive);
test('allies are opt-in and the solo loss condition is unchanged', () => {
  newGame(1);
  expect(BLD.some((b) => b.f === F)).toBe(false);
  bDestroy(BLD[0]);
  expect(G.over).toBe(true);
});
test.each([HUMAN, F])('the last allied keep determines defeat after losing faction %i', (first) => {
  start();
  const keep = (f: number) => {
    const b = BLD.find((b) => b.f === f && b.def.key === 'cc');
    if (!b) throw Error('missing keep');
    return b;
  };
  expect(canHit(HUMAN, F)).toBe(false);
  expect(canHit(FACTION.horde, F)).toBe(true);
  bDestroy(keep(first));
  expect(G.over).toBe(false);
  bDestroy(keep(first === F ? HUMAN : F));
  expect(G.over).toBe(true);
  expect(G.won).toBe(false);
});
test('independent training, wallet isolation, control, save and replay', () => {
  start();
  const gold = wallet(HUMAN).gold;
  expect(ALLY_BRAIN.sense()).toBe(true);
  think(ALLY_BRAIN);
  expect(wallet(HUMAN).gold).toBe(gold);
  expect(wallet(F).gold).toBeLessThan(gold);
  start(OPEN);
  runSim(G.rules.firstWave, () => troops().length > 0);
  const soldier = troops()[0];
  expect(soldier).toBeDefined();
  const lab = BLD.find((b) => b.f === F && b.def.key === 'barracks');
  if (!lab) throw Error('missing barracks');
  expect(command({ t: 'train', id: lab.id, unit: 'ranger' })).not.toBe('');
  expect(command({ t: 'order', ids: [soldier.id], x: 1, z: 1, kind: 'attack' })).not.toBe('');
  expect(command({ t: 'order', ids: [soldier.id], x: 1, z: 1, kind: 'attack', f: F })).not.toBe('');
  expect(CMD.log).toHaveLength(0);
  const save = saveGame();
  runSim(ALLY_PLAN.interval * 3);
  const expected = stateHash();
  const step = G.step;
  loadGame(save);
  runSim(ALLY_PLAN.interval * 3);
  expect(stateHash()).toBe(expected);
  replayGame(1, 5, [], step, OPEN, rules);
  expect(stateHash()).toBe(expected);
});
test('the ally upgrades towers and pays for repairs on its own buildings only', () => {
  start();
  Z.n = 0;
  const upgraded = () => BLD.some((b) => b.f === F && b.def.key === 'tower' && b.lv > 1);
  expect(runSim(G.rules.firstWave, upgraded)).toBe(true);
  const keep = BLD.find((b) => b.f === F && b.def.key === 'cc');
  if (!keep) throw Error('missing keep');
  keep.hp /= 2;
  BLD[0].hp /= 2;
  wallet(F).gold = wallet(F).wood = rules.startGold;
  const gold = wallet(HUMAN).gold;
  expect(ALLY_BRAIN.sense()).toBe(true);
  think(ALLY_BRAIN);
  expect(keep.rep).toBeGreaterThan(0);
  expect(BLD[0].rep).toBe(0);
  expect(wallet(HUMAN).gold).toBe(gold);
});
test('recommended highland base receives allied relief while guards stay home', () => {
  newGame(1, 2026, LOBBY_DEFAULT_MAP, rules);
  const [x, z] = findRecommendedBase();
  expect(command({ t: 'foundBase', x, z })).toBe('');
  Z.n = 0;
  expect(runSim(G.rules.firstWave, () => troops().length > ALLY_PLAN.guard)).toBe(true);
  const k = dummy(CAMP.x + 5, CAMP.z);
  visionUpdate();
  expect(ALLY_BRAIN.sense()).toBe(true);
  think(ALLY_BRAIN);
  const relief = troops().filter((s) => s.order.x === Z.x[k] && s.order.z === Z.z[k]);
  expect(relief.length).toBeGreaterThan(0);
  expect(troops().length - relief.length).toBeGreaterThanOrEqual(ALLY_PLAN.guard);
});
