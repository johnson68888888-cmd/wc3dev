// Burnt ground belongs to the world: it stays put, cools, and leaves the window cleanly.
import { expect, test } from 'vitest';
import { HEAT_CELL, HEAT_EDGE, HeatField } from './heat-field.ts';

test('ground behind the mountain lord stays where it burnt and cools there', () => {
  const f = new HeatField();
  f.centre(3, -7);
  f.ring(3, -7, 0, 6, 1, 0);
  expect(f.at(3, -7)).toBe(1);
  expect(f.at(3 + 5.6, -7)).toBe(1);
  expect(f.at(3 + 6.4, -7)).toBe(0);
  for (let i = 1; i <= 20; i++) {
    f.centre(3 + i * 0.4, -7);
    f.cool(0.1);
  }
  const behind = f.at(3, -7);
  expect(behind).toBeGreaterThan(0.1);
  expect(behind).toBeLessThan(0.3);
  // never touched by the fire: following it warms nothing
  expect(f.at(3 + 8, -7)).toBe(0);
});

test('cells entering the window are cold even where the buffer held old heat', () => {
  const f = new HeatField();
  f.centre(0, 0);
  f.ring(0, 0, 0, 4, 1, 1);
  const lap = HEAT_EDGE * HEAT_CELL;
  for (let x = 0; x <= lap; x += 0.7) f.centre(x, 0);
  f.centre(lap, 0);
  for (let x = -4; x <= 4; x += 0.5) expect(f.at(lap + x, 0)).toBe(0);
  f.ring(lap, 0, 0, 4, 1, 1);
  f.centre(lap * 9, 40);
  expect(f.at(lap * 9, 40)).toBe(0);
});

test('uploads a wrapped hot patch once and removes its bytes on a wipe or a clear', () => {
  const f = new HeatField();
  expect(f.cool(0)).toBe(true);
  expect(f.cool(0.2)).toBe(false);
  f.ring(0, 0, 0, 1.9, 0.6, 0.8, 1, 0.2);
  expect(f.cool(0)).toBe(true);
  expect(f.cool(0)).toBe(false);
  const lap = HEAT_CELL * HEAT_EDGE;
  for (const i of [0, HEAT_EDGE - 1, (HEAT_EDGE - 1) * HEAT_EDGE, HEAT_EDGE ** 2 - 1]) {
    expect(Array.from(f.bytes.subarray(i * 4, i * 4 + 4))).toEqual([153, 51, 204, 0]);
  }
  f.centre(lap * 0.7, 0);
  expect(f.cool(0)).toBe(true);
  expect(f.bytes.some(Boolean)).toBe(false);
  f.ring(lap * 0.7, 0, 0, 3, 1, 1);
  expect(f.cool(0.1)).toBe(true);
  f.clear();
  expect(f.cool(0)).toBe(true);
  expect(f.bytes.some(Boolean)).toBe(false);
});

test('a ring heats its band only and everything goes out in the end', () => {
  const f = new HeatField();
  f.centre(0, 0);
  f.ring(0, 0, 5, 7, 0.8, 0, 0.5);
  expect(f.at(0, 0)).toBe(0);
  expect(f.at(6, 0)).toBeCloseTo(0.4);
  f.cool(0.01);
  expect(f.alive).toBe(true);
  for (let i = 0; i < 400; i++) f.cool(0.1);
  expect(f.alive).toBe(false);
  expect(Math.max(...f.bytes)).toBe(0);
});

test('ground that is only frozen stays marked until the frost is gone', () => {
  const field = new HeatField([0.95, 5.5, 2.6]);
  field.ring(0, 0, 0, 2, 0, 0.9);
  field.cool(1);
  expect(field.alive).toBe(true);
  field.cool(30);
  expect(field.alive).toBe(false);
});
