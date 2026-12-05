// Sim step and flow-field cost at the DESIGN.md scale target (3000 zombies sieging the camp). Run: npm run bench.
import { test } from 'vitest';
import { computeFlow } from './flow.ts';
import { siege, siegeStep } from './siege-fixture.ts';

test('siege, 3000 zombies', async ({ bench }) => {
  siege();
  for (let i = 0; i < 40; i++) siegeStep(); // the horde reaches the walls
  await bench('simStep (20 Hz)', siegeStep).run({ time: 3000 });
}, 60_000);

test('flow field over the siege base', async ({ bench }) => {
  siege();
  await bench('computeFlow', computeFlow).run({ time: 2000 });
}, 60_000);
