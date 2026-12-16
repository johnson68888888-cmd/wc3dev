// The horde's plan (data/horde-plan.ts, design/horde-buildings.md 5.1): phases in order, each reached from named
// checks and never left; the hatching phase grows only a few spawning pools until every mutation is under way;
// the last phase, after the King falls, only guards the nests.
import { expect, test } from 'vitest';
import { BLD } from '../buildings/buildings.ts';
import { FACTION } from '../data/factions.ts';
import { RAISE } from '../data/horde-buildings.ts';
import { HORDE_PLAN, type HordePhase } from '../data/horde-plan.ts';
import { MUTATION_KEYS } from '../data/mutations.ts';
import { runSim } from '../dev/test-fixtures.ts';
import { newGame } from '../sim/game.ts';
import { G, wallet } from '../sim/game-state.ts';
import type { Horde } from './faction-state.ts';
import { hordeMay, hordePhase, planRow, sensePlan } from './horde-plan.ts';
import { horde } from './horde-state.ts';

const H = FACTION.horde;
const pools = (): number => BLD.filter((b) => b.alive && b.f === H && b.def.key === 'pool').length;

function nightmare(essence: number): Horde {
  newGame(2.2, 3);
  G.nextWave = 1e9;
  wallet(H).essence = essence;
  return horde() as Horde;
}

test('the plan opens with no checks and no pools, and later phases add to what the horde may do until the last', () => {
  expect(HORDE_PLAN[0].from).toHaveLength(0);
  expect(HORDE_PLAN[0].pools).toBe(0);
  expect(new Set(HORDE_PLAN.map((p) => p.name)).size).toBe(HORDE_PLAN.length);
  const end = HORDE_PLAN.length - 1;
  for (let i = 1; i <= end; i++) expect(HORDE_PLAN[i].from.length).toBeGreaterThan(0);
  for (let i = 1; i < end; i++) {
    for (const a of HORDE_PLAN[i - 1].acts) expect(HORDE_PLAN[i].acts).toContain(a);
    expect(HORDE_PLAN[i].pools).toBeGreaterThanOrEqual(HORDE_PLAN[i - 1].pools);
  }
  const last: HordePhase = HORDE_PLAN[end];
  expect(last.allIn).toBe(true);
  expect(last.acts).toContain('defend');
  expect(last.acts).not.toContain('surge');
});

test('the phase follows the pool wave, the mutations and the last wave, and never goes back', () => {
  const h = nightmare(0);
  expect(hordePhase(h)).toBe(0);
  expect(hordeMay('pool')).toBe(false);
  G.wave = RAISE.poolWave;
  expect(hordePhase(h)).toBe(1);
  h.mutations = [...MUTATION_KEYS];
  expect(hordePhase(h)).toBe(2);
  G.wave = G.rules.waves;
  sensePlan(h);
  expect(h.stage).toBe(3);
  G.bossDead = true;
  sensePlan(h);
  expect(h.stage).toBe(HORDE_PLAN.length - 1);
  G.wave = 0;
  G.bossDead = false;
  h.mutations = [];
  sensePlan(h);
  expect(h.stage).toBe(HORDE_PLAN.length - 1);
  expect(planRow()).toBe(HORDE_PLAN[HORDE_PLAN.length - 1]);
});

test('while hatching the horde holds its pools to the plan, and grows more once mutations are all under way', () => {
  const h = nightmare(3000);
  G.wave = RAISE.poolWave;
  h.mutations = [];
  runSim(20);
  expect(h.stage).toBe(1);
  expect(pools()).toBeGreaterThan(0);
  expect(pools()).toBeLessThanOrEqual(HORDE_PLAN[1].pools);
  h.mutations = [...MUTATION_KEYS];
  wallet(H).essence = 3000;
  runSim(20);
  expect(h.stage).toBe(2);
  expect(pools()).toBeGreaterThan(HORDE_PLAN[1].pools);
});
