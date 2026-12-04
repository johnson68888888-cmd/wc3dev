// Sim step cost at the DESIGN.md scale target (3000 zombies sieging the camp). Run: npm run bench.
import { test } from 'vitest';
import { siege, siegeStep } from './siege-fixture.ts';

test('siege, 3000 zombies', async ({ bench }) => {
  siege();
  for (let i = 0; i < 120; i++) siegeStep(); // the horde reaches the walls
  await bench('simStep (60 Hz)', siegeStep).run({ time: 3000 });
}, 60_000);
