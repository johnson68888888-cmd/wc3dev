// The horde's end of game (design/horde-buildings.md 5.1): a nest under attack buys defenders by the attackers'
// number; a door group that wanders too long goes by plain chase so the game can end; once the King falls after
// the last wave, the horde spends all its essence on one raid and then only guards its nests.
import { expect, test } from 'vitest';
import { BLD, type Building } from '../buildings/buildings.ts';
import { TROOPS as T } from '../data/horde-buildings.ts';
import { HORDE_PLAN } from '../data/horde-plan.ts';
import { MUTATION_KEYS } from '../data/mutations.ts';
import { freeNear, runSim } from '../dev/test-fixtures.ts';
import { newGame } from '../sim/game.ts';
import { G, wallet } from '../sim/game-state.ts';
import { uSpawn } from '../units/units.ts';
import type { Horde } from './faction-state.ts';
import { guardNests } from './horde-guard.ts';
import { sensePlan } from './horde-plan.ts';
import { HORDE_F, horde } from './horde-state.ts';
import { surge } from './horde-troops.ts';

function nightmare(essence: number): { h: Horde; nest: Building } {
  newGame(2.2, 3);
  G.nextWave = 1e9;
  wallet(HORDE_F).essence = essence;
  const h = horde() as Horde;
  const nest = BLD.find((b) => b.alive && b.done && b.f === HORDE_F && b.def.key === 'nest');
  if (!nest) throw Error('no nest');
  return { h, nest };
}
const queued = (b: Building): number => G.spawnQ.filter((q) => q.at === b.id).length;

test('a nest hit by soldiers buys defenders at its door by their number, and none once the hits stop', () => {
  const { nest } = nightmare(5000);
  for (let k = 0; k < 6; k++) uSpawn('ranger', ...freeNear(nest.x + 8, nest.z + k));
  nest.hitT = G.time - T.defendT - 1;
  guardNests();
  expect(queued(nest)).toBe(0);
  nest.hitT = G.time;
  guardNests();
  const n = queued(nest);
  expect(n).toBeGreaterThan(0);
  expect(n).toBeLessThanOrEqual(T.guardMax);
  guardNests();
  expect(queued(nest)).toBe(n);
});

test('a nest defends with its reserve too, which a raid would keep', () => {
  const { nest } = nightmare(60);
  uSpawn('ranger', ...freeNear(nest.x + 8, nest.z));
  nest.hitT = G.time;
  guardNests();
  expect(queued(nest)).toBeGreaterThan(0);
});

test('after the King falls the horde raids once with all its essence and then only guards', () => {
  const { h } = nightmare(3000);
  h.mutations = [...MUTATION_KEYS];
  G.wave = G.rules.waves;
  sensePlan(h);
  expect(h.stage).toBe(HORDE_PLAN.length - 2);
  G.bossDead = true;
  const q = G.spawnQ.length;
  expect(runSim(10, () => h.stage === HORDE_PLAN.length - 1)).toBe(true);
  expect(h.stage).toBe(HORDE_PLAN.length - 1);
  expect(G.spawnQ.length).toBeGreaterThan(q);
  expect(wallet(HORDE_F).essence).toBeLessThan(3000 - T.surge);
  wallet(HORDE_F).essence = 5000;
  G.night = true;
  const r = G.spawnQ.length;
  surge();
  expect(G.spawnQ.length).toBe(r);
});
