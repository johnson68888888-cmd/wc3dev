// Work cycles, cancellations, recruit emergence and safe mooring on a real coast.
import { expect, test } from 'vitest';
import { ECO_TICK } from '../data/game.ts';
import { DEFAULT_MAP } from '../data/map.ts';
import { UDEF } from '../data/units.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { emerging, exitDoor } from '../units/exit-view.ts';
import { uSpawn } from '../units/units.ts';
import { CELL, cellIdx, gBlock } from '../world/grid.ts';
import { placeBuilding } from './buildings.ts';
import { cartTravel, findBerth, gateTravel, millRunning } from './work-state.ts';

test('the saw stops on exhausted plots or unfinished buildings', () => {
  freshGame();
  const b = placeBuilding('saw', 12.5, 12.5, true);
  b.woodRate = 0;
  expect(millRunning(b)).toBe(false);
  b.woodRate = 8;
  expect(millRunning(b)).toBe(true);
  b.done = false;
  expect(millRunning(b)).toBe(false);
});

test('the barracks gate anticipates a real recruit and closes on cancellation', () => {
  freshGame();
  const b = placeBuilding('barracks', 12, 12, true);
  b.queue.push('ranger');
  expect(gateTravel(b)).toBe(0);
  b.qt = UDEF.ranger.bt - 0.9;
  expect(gateTravel(b)).toBeGreaterThan(0);
  expect(gateTravel(b)).toBeLessThan(1);
  b.qt = UDEF.ranger.bt - 0.2;
  expect(gateTravel(b)).toBe(1);
  b.queue.length = 0;
  expect(gateTravel(b)).toBe(0);
});

test('the mine cart parks at handover and on loss of control', () => {
  expect(cartTravel(true, ECO_TICK / 2)).toBeCloseTo(-0.67);
  expect(cartTravel(false, ECO_TICK / 2)).toBe(0);
  expect(cartTravel(true, ECO_TICK)).toBeCloseTo(0);
  expect(cartTravel(true, 0)).toBeCloseTo(0);
});

test('berths use water on the lab coast, respect other hulls and never appear inland', () => {
  newGame(1, 5, { ...DEFAULT_MAP, seed: 21, size: 'small', water: 'sea', relief: 'flat', trees: 'sparse' });
  const dock = placeBuilding('dock', 55.5, -0.5, true);
  const slot = findBerth(dock, new Set());
  expect(slot).toBeDefined();
  if (!slot) return;
  expect(gBlock[cellIdx(slot.x, slot.z)]).toBe(CELL.water);
  const other = findBerth(dock, new Set([slot]));
  if (other) expect(Math.hypot(slot.x - other.x, slot.z - other.z)).toBeGreaterThanOrEqual(2.5);
  const inland = placeBuilding('dock', 10, 10, true);
  expect(findBerth(inland, new Set())).toBeUndefined();
});

test('a recruit steps through the doorway once and immediately responds to damage', () => {
  freshGame();
  const s = uSpawn('ranger', 12, 14.8);
  exitDoor(12, Math.fround(14.8));
  expect(emerging(s)).toBeCloseTo(0.8);
  G.time += 0.25;
  expect(emerging(s)).toBeLessThan(0.8);
  expect(emerging(s)).toBeGreaterThan(0);
  s.hp--;
  expect(emerging(s)).toBe(0);
  s.hp++;
  expect(emerging(s)).toBe(0);
});
