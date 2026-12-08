// Sim step time, allocation and flow-field cost at the DESIGN.md scale target (3000 zombies sieging the camp).
// Run: npm run bench.
import { machineScale, simAllocBytes } from '@wc3dev/devtools/bench';
import { expect, test } from 'vitest';
import { computeFlow } from './flow.ts';
import { army, siege, siegeStep } from './siege-fixture.ts';

/** Desktop sim budget per 20 Hz step, ms (docs/rules/performance.md); a step that rebuilds the flow field included. */
const STEP_BUDGET_MS = 4;
/** Bytes a siege step may allocate (docs/rules/performance.md: hot paths don't allocate; the seeded rng's boxed
 *  results are the ≈ 6 KB left). */
const STEP_ALLOC_BUDGET = 12 * 1024;
let stepMs = 0;
/** The time budget on this machine, measured just before each timed bench: CI runners differ by up to ~1.6× in
 *  speed, and a shared runner's speed drifts within a run (docs/rules/performance.md, Benchmarks). */
function budgetMs(what: string): number {
  const scale = machineScale();
  console.log(`${what}: budget ${(STEP_BUDGET_MS * scale).toFixed(2)} ms (machine scale ${scale.toFixed(2)})`);
  return STEP_BUDGET_MS * scale;
}

test('siege, 3000 zombies', async ({ bench }) => {
  siege();
  for (let i = 0; i < 40; i++) siegeStep(); // the horde reaches the walls
  const budget = budgetMs('step');
  stepMs = (await bench('simStep (20 Hz)', siegeStep).run({ time: 3000 })).latency.p50;
  expect(stepMs).toBeLessThan(budget);
}, 60_000);

/** Steps timed per fresh army: its soldiers thin the horde to a quarter within ≈ 1200 steps. */
const ARMY_WINDOW = 200;
let armySteps = 0;
function armyRefresh(): void {
  if (armySteps++ % ARMY_WINDOW) return;
  army();
  for (let i = 0; i < 40; i++) siegeStep();
}

test('siege fought by 60 soldiers and a geared hero', async ({ bench }) => {
  const budget = budgetMs('army step');
  const run = bench('simStep, army (20 Hz)', { beforeEach: armyRefresh }, siegeStep).run({ time: 3000 });
  const ms = (await run).latency.p50;
  console.log(`army step: ${ms.toFixed(2)} ms (median)`);
  expect(ms).toBeLessThan(budget);
}, 60_000);

test('flow field over the siege base', async ({ bench }) => {
  siege();
  const budget = budgetMs('step + flow');
  const flowMs = (await bench('computeFlow', computeFlow).run({ time: 2000 })).latency.p50;
  console.log(`step + flow: ${stepMs.toFixed(2)} + ${flowMs.toFixed(2)} ms (medians)`);
  expect(stepMs + flowMs).toBeLessThan(budget);
}, 60_000);

test('a siege step allocates almost nothing', () => {
  const a = simAllocBytes({ module: 'games/bastion3d/src/siege-fixture.ts', setup: 'siege', step: 'siegeStep' });
  expect(a.bytes, a.top).toBeLessThan(STEP_ALLOC_BUDGET);
}, 60_000);

test('a step of the siege fought by soldiers and a geared hero allocates almost nothing', () => {
  const a = simAllocBytes({ module: 'games/bastion3d/src/siege-fixture.ts', setup: army.name, step: siegeStep.name });
  expect(a.bytes, a.top).toBeLessThan(STEP_ALLOC_BUDGET);
}, 60_000);
