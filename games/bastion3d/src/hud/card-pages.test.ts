// Command card slots: the build menu fits every build-bar building plus back, in rows of four.
import { expect, test } from 'vitest';
import { BUILD_ORDER } from '../data/buildings.ts';
import { cardSlots } from './card-cmd.ts';

test('cardSlots: at least 4 × 3, grows by rows so every command plus the last slot fits', () => {
  expect(cardSlots(0)).toBe(12);
  expect(cardSlots(11)).toBe(12);
  expect(cardSlots(12)).toBe(16);
  const n = cardSlots(BUILD_ORDER.length);
  expect(n % 4).toBe(0);
  expect(n).toBeGreaterThan(BUILD_ORDER.length);
});
