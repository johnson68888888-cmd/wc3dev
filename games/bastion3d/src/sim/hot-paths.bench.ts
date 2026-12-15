// Isolate overlapping sight, shooter acquisition and quiet siege paths from the cost of a full step.
import { expect, test } from 'vitest';
import { DEFAULT_MAP } from '../data/map.ts';
import { army, siegeStep } from '../dev/siege-fixture.ts';
import { stateHash } from '../save/state-hash.ts';
import { SHOT, SHOT_RANGE, SHOT_X, SHOT_Z, zNearestClear } from '../units/shot-los.ts';
import { zombieSlope } from '../world/slope-speed.ts';
import { visionUpdate } from '../world/vision.ts';
import { pileBegin } from '../zombies/corpse-pile.ts';
import { noiseAt, noiseWake } from '../zombies/noise.ts';
import { Z } from '../zombies/zombies.ts';
import { newGame } from './game.ts';
import { SIM_HZ } from './sim.ts';

const dir = new Float64Array([1, 0, 0]);
function slopes(): void {
  for (let i = 0; i < Z.n; i++) zombieSlope(i, dir);
}
function volley(): void {
  for (let i = 0; i < 32; i++) noiseAt(25, i, 1);
  noiseWake();
}
test('army hot paths', async ({ bench }) => {
  army();
  for (let i = 0; i < 40; i++) siegeStep();
  console.log('army hash', stateHash());
  SHOT[SHOT_X] = 20;
  SHOT[SHOT_Z] = 0;
  SHOT[SHOT_RANGE] = 20;
  const target = zNearestClear(-1);
  expect(target).toBeGreaterThanOrEqual(0);
  console.log('visionUpdate', (await bench('visionUpdate', visionUpdate).run({ time: 750 })).latency.p50);
  console.log('zNearestClear', (await bench('zNearestClear', () => zNearestClear(-1)).run({ time: 750 })).latency.p50);
  console.log('noise volley', (await bench('noise volley', volley).run({ time: 500 })).latency.p50);
  console.log('zombieSlope crowd', (await bench('zombieSlope crowd', slopes).run({ time: 500 })).latency.p50);
  console.log('pileBegin', (await bench('pileBegin', () => pileBegin(1 / SIM_HZ)).run({ time: 500 })).latency.p50);
  expect(zNearestClear(-1)).toBe(target);
}, 30000);

for (const size of [DEFAULT_MAP.size, 'giant'] as const)
  test(`opening ${size}`, async ({ bench }) => {
    newGame(1, 1, { ...DEFAULT_MAP, size });
    console.log(
      `opening step ${size}`,
      (
        await bench(
          `opening step ${size}`,
          {
            beforeEach: () => {
              if (++steps % 1000 === 0) newGame(1, 1, { ...DEFAULT_MAP, size });
            },
          },
          siegeStep,
        ).run({ time: 500 })
      ).latency.p50,
    );
  }, 30000);
let steps = 0;
