// Presentation choices must not affect the simulation or its replay.
import { expect, test } from 'vitest';
import { limitSpeed, speedFlash, stepSpeed } from '../app/speed.ts';
import { WATCH } from '../data/settings.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { stateHash } from '../save/state-hash.ts';
import { CAMP } from '../world/grid.ts';
import { spectating, watchAt, watchFrame, watchToggle, watchWave } from './spectator.ts';

test('incidents queue by priority, manual movement ends the shot immediately', () => {
  freshGame();
  const hash = stateHash();
  const cam = { tx: 0, tz: 0 };
  watchToggle();
  watchWave(1);
  watchFrame(cam, 0, false);
  expect(cam.tx).toBeGreaterThan(CAMP.x);
  const first = { ...cam };
  watchAt('camp', 3, 4);
  watchAt('alert', 6, 7);
  watchAt('ultimate', 8, 9);
  watchWave(2);
  watchFrame(cam, WATCH.shot - 1, false);
  expect(cam).toEqual(first);
  watchFrame(cam, 1, false);
  expect(cam).toEqual({ tx: 8, tz: 9 });
  watchAt('alert', 6, 7);
  watchAt('camp', 3, 4);
  watchFrame(cam, WATCH.shot, false);
  expect(cam).toEqual({ tx: 6, tz: 7 });
  watchFrame(cam, 0, true);
  expect(spectating.value).toBe(false);
  expect(stateHash()).toBe(hash);
});

test('5x needs L4 and falls back on the first over-budget frame', () => {
  freshGame();
  const hash = stateHash();
  expect(stepSpeed(3, 1)).toBe(3);
  expect(stepSpeed(3, 1, true)).toBe(5);
  expect(stepSpeed(5, -1, true)).toBe(3);
  expect(limitSpeed(5, false)).toBe(3);
  expect(limitSpeed(5, true, WATCH.frameMs)).toBe(5);
  const flash = speedFlash.value;
  expect(limitSpeed(5, true, WATCH.frameMs + 1)).toBe(3);
  expect(speedFlash.value).toBe(flash + 1);
  expect(limitSpeed(5, true, 0.1, WATCH.minProgress)).toBe(5);
  expect(limitSpeed(5, true, 0.1, WATCH.minProgress - 0.01)).toBe(3);
  expect(limitSpeed(3, true, 0.1, 0.1)).toBe(3);
  expect(speedFlash.value).toBe(flash + 2);
  expect(stateHash()).toBe(hash);
});
