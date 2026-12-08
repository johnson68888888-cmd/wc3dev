// Slope speed: 1 on the flat, below 1 uphill, above 1 downhill, clamped; a seeded run on tilted ground stays
// deterministic.
import { beforeEach, expect, test } from 'vitest';
import { SLOPE } from './data/game.ts';
import { EV } from './events.ts';
import { newGame } from './game.ts';
import { CELL, cellX, gBlock, gHeight, HALF, NN } from './grid.ts';
import { cornerHeights } from './heights.ts';
import { SIM_HZ, simStep } from './sim.ts';
import { slopeSpeed } from './slope-speed.ts';
import { stateHash } from './state-hash.ts';

/** Ground rising `rise` m per metre along +x over the whole map. */
function tilt(rise: number): void {
  for (let c = 0; c < NN; c++) {
    gBlock[c] = CELL.free;
    gHeight[c] = (cellX(c) - HALF) * rise;
  }
  cornerHeights();
}

beforeEach(() => newGame(1, 5));

test('flat ground = 1, uphill slower, downhill faster', () => {
  tilt(0);
  expect(slopeSpeed(0, 0, SLOPE.probe, 0)).toBe(1);
  expect(slopeSpeed(0, 0, 0, 0)).toBe(1);
  tilt(0.1);
  const up = slopeSpeed(0, 0, SLOPE.probe, 0);
  const down = slopeSpeed(0, 0, -SLOPE.probe, 0);
  expect(up).toBeCloseTo(1 - 0.1 * SLOPE.up, 4);
  expect(down).toBeCloseTo(1 + 0.1 * SLOPE.down, 4);
  expect(up).toBeLessThan(1);
  expect(down).toBeGreaterThan(1);
  expect(slopeSpeed(0, 0, 0, SLOPE.probe)).toBe(1);
});

test('the factor is clamped to the table range on steep ground', () => {
  tilt(5);
  expect(slopeSpeed(0, 0, SLOPE.probe, 0)).toBe(SLOPE.min);
  expect(slopeSpeed(0, 0, -SLOPE.probe, 0)).toBe(SLOPE.max);
});

test('a seeded run on tilted ground gives the same state hash', () => {
  const run = (): string => {
    newGame(1, 7);
    tilt(0.15);
    for (let i = 0; i < 900; i++) {
      simStep(1 / SIM_HZ);
      EV.clear();
    }
    return stateHash();
  };
  const a = run();
  expect(run()).toBe(a);
});
