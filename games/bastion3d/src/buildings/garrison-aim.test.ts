// Garrison aim: the spatial-hash search picks the same zombie as a scan of every zombie, and keeps a target it has.
import { expect, test } from 'vitest';
import { GARRISON_VIEW } from '../data/view-units.ts';
import { siege, siegeStep } from '../dev/siege-fixture.ts';
import { Z, ZSTATE } from '../zombies/zombies.ts';
import { garrisonAim } from './garrison-aim.ts';

/** Nearest living zombie within range of (x, z) by checking all of them. */
function bruteNearest(x: number, z: number, range: number): number {
  let best = -1;
  let bestD2 = range * range;
  for (let i = 0; i < Z.n; i++) {
    if (Z.state[i] === ZSTATE.dying) continue;
    const d2 = (Z.x[i] - x) ** 2 + (Z.z[i] - z) ** 2;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = i;
    }
  }
  return best;
}

test('garrison aim matches a full scan at 40 points of a siege', () => {
  siege();
  for (let i = 0; i < 600; i++) siegeStep();
  let found = 0;
  for (let k = 0; k < 40; k++) {
    const a = (k / 40) * Math.PI * 2;
    const r = 10 + (k % 5) * 6;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const want = bruteNearest(x, z, 15);
    expect(garrisonAim(x, z, 15, -1)).toBe(want);
    if (want >= 0) found++;
  }
  expect(found).toBeGreaterThan(20);
});

test('garrison aim keeps its target until another is clearly closer', () => {
  siege();
  for (let i = 0; i < 600; i++) siegeStep();
  const x = Z.x[0] + 4;
  const z = Z.z[0];
  const near = garrisonAim(x, z, 30, -1);
  expect(near).toBeGreaterThanOrEqual(0);
  const keepD2 = (Z.x[0] - x) ** 2 + (Z.z[0] - z) ** 2;
  const nearD2 = (Z.x[near] - x) ** 2 + (Z.z[near] - z) ** 2;
  const kept = garrisonAim(x, z, 30, 0);
  expect(kept).toBe(nearD2 < keepD2 * GARRISON_VIEW.switchD2 ? near : 0);
  expect(garrisonAim(x, z, 1, 0)).not.toBe(0);
});
