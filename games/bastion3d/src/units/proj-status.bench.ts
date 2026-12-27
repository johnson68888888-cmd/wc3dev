// Projectile flight (PROJ_MAX in flight) and status run-down (every status on 3000 zombies) against time and
// allocation budgets, beside the siege step bench. Run: npm run bench -- proj-status.
import { machineScale, simAllocBytes } from '@wc3dev/devtools/bench';
import { expect, test } from 'vitest';
import { projSetup, projStep, statusSetup, statusStep } from '../dev/proj-status-fixture.ts';
import { PROJ_MAX } from './proj-store.ts';

/** Desktop budgets per 20 Hz step, ms: ≈ 3× the time measured on the reference machine (0.03 and 0.02 ms). */
const PROJ_BUDGET_MS = 0.1;
const STATUS_BUDGET_MS = 0.08;
/** Bytes either step may allocate (docs/rules/performance.md: hot paths don't allocate). */
const ALLOC_BUDGET = 4 * 1024;
const FIXTURE = 'games/bastion3d/src/dev/proj-status-fixture.ts';

test(`stepProjs, ${PROJ_MAX} projectiles over 3000 zombies`, async ({ bench }) => {
  projSetup();
  const budget = PROJ_BUDGET_MS * machineScale();
  const ms = (await bench('stepProjs', projStep).run({ time: 2000 })).latency.p50;
  console.log(`stepProjs: ${ms.toFixed(4)} ms (median), budget ${budget.toFixed(3)} ms`);
  expect(ms).toBeLessThan(budget);
}, 60_000);

test('zStatusStep, every status on 3000 zombies', async ({ bench }) => {
  statusSetup();
  const budget = STATUS_BUDGET_MS * machineScale();
  const ms = (await bench('zStatusStep loop', statusStep).run({ time: 2000 })).latency.p50;
  console.log(`zStatusStep: ${ms.toFixed(4)} ms (median), budget ${budget.toFixed(3)} ms`);
  expect(ms).toBeLessThan(budget);
}, 60_000);

test('stepProjs allocates almost nothing', () => {
  const a = simAllocBytes({ module: FIXTURE, setup: 'projSetup', step: 'projStep', warm: 3000 });
  console.log(`stepProjs: ${a.bytes} B per step`);
  expect(a.bytes, a.top).toBeLessThan(ALLOC_BUDGET);
}, 60_000);

test('zStatusStep allocates almost nothing', () => {
  const a = simAllocBytes({ module: FIXTURE, setup: 'statusSetup', step: 'statusStep', warm: 3000 });
  console.log(`zStatusStep: ${a.bytes} B per step`);
  expect(a.bytes, a.top).toBeLessThan(ALLOC_BUDGET);
}, 60_000);
