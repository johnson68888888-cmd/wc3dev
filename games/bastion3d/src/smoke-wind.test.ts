// Smoke drift follows the sim wind (windAt), like fire spread, embers and shots: downwind, scaled by strength.
import { beforeEach, expect, test, vi } from 'vitest';
import { SMOKE_SIM } from './data/smoke.ts';
import { SMK, smokeLoad, smokeReset, smokeStep } from './smoke.ts';
import { freshGame } from './test-fixtures.ts';

const wind = vi.hoisted(() => ({ dir: 0, amp: 0 }));
vi.mock('./wind-sim.ts', () => ({ windAt: () => wind }));

const DT = 0.05;
const STEPS = 10;

beforeEach(() => {
  freshGame();
  smokeReset();
});

/** One cloud at the origin, stepped STEPS times; returns its displacement. */
function drifted(dir: number, amp: number): [number, number] {
  wind.dir = dir;
  wind.amp = amp;
  smokeLoad({
    x: Float64Array.of(0),
    z: Float64Array.of(0),
    r: Float64Array.of(SMOKE_SIM.r0),
    ttl: Float64Array.of(5),
  });
  for (let i = 0; i < STEPS; i++) smokeStep(DT);
  return [SMK.x[0], SMK.z[0]];
}

test('clouds move along the wind direction at drift × strength', () => {
  const run = SMOKE_SIM.drift * 0.5 * DT * STEPS;
  const [x, z] = drifted(Math.PI / 3, 0.5);
  expect(x).toBeCloseTo(Math.cos(Math.PI / 3) * run, 9);
  expect(z).toBeCloseTo(Math.sin(Math.PI / 3) * run, 9);
});

test('a stronger wind moves the cloud proportionally farther', () => {
  const weak = drifted(0, 0.25);
  const strong = drifted(0, 1);
  expect(strong[0]).toBeCloseTo(weak[0] * 4, 9);
});

test('clouds stand still in no wind', () => {
  expect(drifted(1.2, 0)).toEqual([0, 0]);
});
