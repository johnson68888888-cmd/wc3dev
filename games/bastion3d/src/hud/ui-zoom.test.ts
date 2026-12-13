// HUD zoom: laid out for 1080 px tall windows, Windows scaling counted once, 2× art on dense screens.
import { expect, test } from 'vitest';
import { denseArt, zoomFor } from './ui-zoom.ts';

test('desktop windows scale with their height from a 1080 px layout, times the pref', () => {
  expect(zoomFor(1920, 1080, 1)).toBe(1);
  expect(zoomFor(2560, 1440, 1)).toBeCloseTo(1.333, 3);
  expect(zoomFor(1280, 800, 1)).toBeCloseTo(0.741, 3);
  expect(zoomFor(1920, 1080, 1.2)).toBeCloseTo(1.2, 5);
});

test('4K at 200 % is 1080 CSS px tall: the 1080 layout, not a double zoom', () => {
  expect(zoomFor(3840 / 2, 2160 / 2, 1)).toBe(1);
  expect(zoomFor(4096 / 2, 2160 / 2, 1)).toBe(1);
});

test('phone-sized windows keep the pref alone and tiny windows stop shrinking', () => {
  expect(zoomFor(844, 390, 1)).toBe(1);
  expect(zoomFor(1200, 300, 1)).toBe(0.55);
});

test('2× art from about 1.25 device px per HUD px', () => {
  expect(denseArt(1, 1)).toBe(false);
  expect(denseArt(2, 1)).toBe(true);
  expect(denseArt(1, 2)).toBe(true);
  expect(denseArt(1, 1.333)).toBe(true);
  expect(denseArt(1.25, 0.741)).toBe(false);
});
