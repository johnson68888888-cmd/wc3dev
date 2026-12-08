// Shared HUD formatters: compact counts, m:ss clocks, signed amounts.
import { expect, test } from 'vitest';
import { compact, mmss, signed } from './format.ts';

test('compact: plain below 1000, one decimal with a unit above', () => {
  expect([0, 999.4, 1000, 1234, 12_500, 1_200_000, -1500].map(compact)).toEqual([
    '0',
    '999',
    '1k',
    '1.2k',
    '12.5k',
    '1.2M',
    '-1.5k',
  ]);
});

test('mmss: whole seconds as m:ss, never negative', () => {
  expect([0, 5.9, 65, 600, -3].map(mmss)).toEqual(['0:00', '0:05', '1:05', '10:00', '0:00']);
});

test('signed: explicit plus on gains only', () => {
  expect([12, 0, -35, 1500].map(signed)).toEqual(['+12', '0', '-35', '+1.5k']);
});
