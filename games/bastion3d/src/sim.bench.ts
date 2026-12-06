// Sim step time, allocation and flow-field cost at the DESIGN.md scale target (3000 zombies sieging the camp).
// Run: npm run bench.
import { execFileSync } from 'node:child_process';
import { expect, test } from 'vitest';
import { computeFlow } from './flow.ts';
import { siege, siegeStep } from './siege-fixture.ts';

/** Desktop sim budget per 20 Hz step, ms (docs/rules/performance.md); a step that rebuilds the flow field included. */
const STEP_BUDGET_MS = 4;
/** Bytes a siege step may allocate (docs/rules/performance.md: hot paths don't allocate; the seeded rng's boxed
 *  results are the ≈ 6 KB left). */
const STEP_ALLOC_BUDGET = 12 * 1024;
let stepMs = 0;

test('siege, 3000 zombies', async ({ bench }) => {
  siege();
  for (let i = 0; i < 40; i++) siegeStep(); // the horde reaches the walls
  stepMs = (await bench('simStep (20 Hz)', siegeStep).run({ time: 3000 })).latency.mean;
  expect(stepMs).toBeLessThan(STEP_BUDGET_MS);
}, 60_000);

test('flow field over the siege base', async ({ bench }) => {
  siege();
  const flowMs = (await bench('computeFlow', computeFlow).run({ time: 2000 })).latency.mean;
  expect(stepMs + flowMs).toBeLessThan(STEP_BUDGET_MS);
}, 60_000);

test('a siege step allocates almost nothing', () => {
  const args = ['scripts/sim-alloc.ts', 'games/bastion3d/src/siege-fixture.ts', 'siege', 'siegeStep', '--json'];
  const out = execFileSync('node', args, { encoding: 'utf8' });
  const { bytesPerStep } = JSON.parse(out) as { bytesPerStep: number };
  expect(bytesPerStep).toBeLessThan(STEP_ALLOC_BUDGET);
}, 60_000);
