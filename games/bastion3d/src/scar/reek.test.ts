// The king's breath is paced by age, not by how often the view asks.
import { expect, test } from 'vitest';
import { REEK } from '../data/scars.ts';
import { kingReek, reek } from './reek.ts';

test('a puff leaves the mouth only after the last one has cleared it, and never outruns the cap', () => {
  const fresh = (): number => reek.filter((p) => p.age < REEK.life).length;
  kingReek(1, 2, 3, 0, 1);
  kingReek(1, 2, 3, 0, 1);
  expect(fresh()).toBe(1);
  expect(reek[0]).toMatchObject({ x: 1, y: 2, z: 3, dx: 0, dz: 1, age: 0 });
  for (let i = 0; i < REEK.max * 2; i++) {
    for (const p of reek) p.age += REEK.gap;
    kingReek(i, 2, 3, 0, 1);
  }
  expect(fresh()).toBeLessThanOrEqual(REEK.max);
  // the pool holds a whole life's worth: no puff is taken away while it still shows
  expect(REEK.max * REEK.gap).toBeGreaterThan(REEK.life);
});
