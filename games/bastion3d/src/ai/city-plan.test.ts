// The city plan (data/city-plan.ts): phases of goals, the current phase and its hold through losses.
import { expect, test } from 'vitest';
import { CITY } from '../data/ai.ts';
import { ARMY } from '../data/army.ts';
import { BDEF } from '../data/buildings.ts';
import { CITY_PLAN, type CityPlan } from '../data/city-plan.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { command } from '../sim/commands.ts';
import { SIM_HZ, simStep } from '../sim/sim.ts';
import { cityPhase, stageName } from './city-plan.ts';
import { counts, style } from './city-verbs.ts';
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
