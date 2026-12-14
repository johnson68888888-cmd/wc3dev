// The benchmark scenarios keep exercising the paths they exist to measure.
import { expect, test } from 'vitest';
import { P } from '../units/projectiles.ts';
import { army, siegeStep } from './siege-fixture.ts';

test('army fixture has shots in flight in the window the alloc budget samples', () => {
  army();
  for (let i = 0; i < 1500; i++) siegeStep();
  let flying = 0;
  for (let i = 0; i < 400; i++) {
    siegeStep();
    if (P.n > 0) flying++;
  }
  // round 7 audit: before cc94ad3bf2 smoke hid the horde and no shot flew here, so the bench missed `shoot`
  expect(flying).toBeGreaterThan(40);
});
