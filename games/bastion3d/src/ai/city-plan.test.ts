// The city plan (data/city-plan.ts): phases of goals, the current phase and its hold through losses.

import { expect, test } from 'vitest';
import { BLD } from '../buildings/buildings.ts';
import { CITY } from '../data/ai.ts';
import { ARMY } from '../data/army.ts';
import { BDEF } from '../data/buildings.ts';
import { CITY_PLAN, type CityPlan, type Step } from '../data/city-plan.ts';
import { LOBBY_DEFAULT_MAP } from '../data/map.ts';
import { DEFAULT_RULES } from '../data/rules.ts';
import { freshGame, runSim } from '../dev/test-fixtures.ts';
import { command } from '../sim/commands.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ, simStep } from '../sim/sim.ts';
import { findRecommendedBase } from '../world/found-base.ts';
import { cityPhase, stageName } from './city-plan.ts';
import { counts, deferred, style } from './city-verbs.ts';
import { playerDeputy } from './control-state.ts';

const plans: [string, CityPlan][] = Object.entries(CITY_PLAN);

test('every plan names known buildings, ends in expansion and gives each build a target', () => {
  for (const [, plan] of plans) {
    expect(plan.phases.at(-1)?.name).toBe('扩张');
    expect(new Set(plan.phases.map((p) => p.name)).size).toBe(plan.phases.length);
    for (const s of [...plan.always, ...plan.phases.flatMap((p) => p.steps)]) {
      if (s.key) expect(BDEF[s.key]).toBeDefined();
      if (s.do === 'build' || s.do === 'hero') expect(s.upTo).toBeDefined();
      if (s.do === 'stop') expect(s.if?.length).toBeGreaterThan(0);
    }
  }
});

test('the L4 campaign moves from the opening through footing and defence as goals are met', () => {
  freshGame();
  expect(command({ t: 'deputy', on: true, level: 4 })).toBe('');
  for (const k of Object.keys(counts) as (keyof typeof counts)[]) counts[k] = 0;
  expect(cityPhase()).toBe(0);
  counts.house = CITY.houses;
  counts.tower = style().openingTowers;
  counts.altar = 1;
  expect(cityPhase()).toBe(1);
  counts.barracks = ARMY.barracks;
  counts.shop = 1;
  expect(cityPhase()).toBe(2);
  counts.house = ARMY.houses;
  counts.tower = ARMY.towers;
  counts.catapult = ARMY.artillery;
  expect(cityPhase()).toBe(3);
  playerDeputy().stage = 3;
  expect(stageName()).toBe('扩张');
});

test('a phase once reached holds when its earlier goals are open again (razed or never built)', () => {
  freshGame();
  expect(command({ t: 'deputy', on: true, level: 4 })).toBe('');
  const d = playerDeputy();
  d.stage = 2;
  for (let i = 0; i < SIM_HZ * 3; i++) simStep(1 / SIM_HZ);
  expect(cityPhase()).toBe(0);
  expect(d.stage).toBe(2);
});

test('early fire on the plateau interrupts but does not cancel the three mill opening', () => {
  newGame(1, 1, { ...LOBBY_DEFAULT_MAP, seed: 1 });
  const [x, z] = findRecommendedBase();
  expect(command({ t: 'foundBase', x, z })).toBe('');
  expect(command({ t: 'deputy', level: 4, style: 'balanced' })).toBe('');
  const productive = () =>
    BLD.filter((b) => b.alive && b.done && b.def.key === 'saw' && b.woodRate >= CITY.sawYield).length;
  expect(runSim(60, () => BLD.some((b) => b.done && b.def.key === 'saw'))).toBe(true);
  const struck = BLD.find((b) => b.def.key === 'saw');
  if (struck) struck.hitT = G.time;
  expect(runSim(CITY.alarm * 3, () => BLD.some((b) => b.def.key === 'tower'))).toBe(true);
  expect(productive()).toBeLessThan(CITY.saws);
  const ok = runSim(100, () => productive() >= CITY.saws);
  expect(ok).toBe(true);
}, 30000);

test('boxed in on the plateau, the planner records a barracks miss and finds room for smaller projects', () => {
  newGame(1, 7, { ...LOBBY_DEFAULT_MAP, size: 'small', seed: 19 }, { ...DEFAULT_RULES, horde: 'off' });
  const [x, z] = findRecommendedBase();
  expect(command({ t: 'foundBase', x, z })).toBe('');
  expect(command({ t: 'deputy', level: 4, style: 'balanced' })).toBe('');
  // Isolate site fallback from the wave's construction freeze.
  G.nextWave = 300;
  expect(runSim(150, () => deferred.key === 'barracks' && deferred.reason === 'site')).toBe(true);
  const next = BLD.length;
  expect(runSim(100, () => BLD.slice(next).some((b) => ['tower', 'saw', 'house'].includes(b.def.key)))).toBe(true);
}, 30000);

test('Nightmare restores a lost altar after the second tower', () => {
  const steps: readonly Step[] = CITY_PLAN.l4.phases[0].steps;
  const altar = steps.findIndex((s) => s.key === 'altar');
  expect(altar).toBeGreaterThan(0);
  const goals = steps.slice(0, altar).filter((s) => s.if?.includes('nightmare'));
  expect(goals.map((s) => [s.key, s.upTo])).toEqual([
    ['house', 'houses'],
    ['tower', 'firstTowers'],
  ]);
});
