// Sim step time and allocation of a round in play (bench-fixture.ts). Run: npm run bench.
import { machineScale, simAllocBytes } from '@wc3dev/devtools/bench';
import { expect, test } from 'vitest';
import { benchSetup, benchStep } from './bench-fixture.ts';

/** Desktop sim budget per step, ms (docs/rules/performance.md). */
const STEP_BUDGET_MS = 4;
/** Hot paths don't allocate: a step may leave at most this many sampled bytes. */
const STEP_ALLOC_BUDGET = 256;

test('a step stays in budget', async ({ bench }) => {
  benchSetup();
  const ms = (await bench('simStep', benchStep).run({ time: 1000 })).latency.p50;
  expect(ms).toBeLessThan(STEP_BUDGET_MS * machineScale());
});

test('a step allocates nothing once warm', () => {
  const module = 'games/_template/src/bench-fixture.ts';
  // a small sim needs many steps before V8 optimizes it; lower tiers box doubles
  const a = simAllocBytes({ module, setup: 'benchSetup', step: 'benchStep', warm: 50_000 });
  expect(a.bytes, a.top).toBeLessThan(STEP_ALLOC_BUDGET);
}, 60_000);
