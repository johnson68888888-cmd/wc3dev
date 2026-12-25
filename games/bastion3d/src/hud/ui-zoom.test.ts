// HUD zoom: laid out for 1080 px tall windows, Windows scaling counted once, 2× art on dense screens.
import { expect, test } from 'vitest';
import { UI_ZOOM } from '../data/view.ts';
import { barFit, denseArt, zoomFor } from './ui-zoom.ts';

test('desktop windows scale with their height from a 1080 px layout, times the pref', () => {
  expect(zoomFor(1080, 1)).toBe(1);
  expect(zoomFor(1440, 1)).toBeCloseTo(1.333, 3);
  expect(zoomFor(800, 1)).toBeCloseTo(0.741, 3);
  expect(zoomFor(1080, 1.2)).toBeCloseTo(1.2, 5);
});

test('4K at 200 % is 1080 CSS px tall: the 1080 layout, not a double zoom', () => {
  expect(zoomFor(2160 / 2, 1)).toBe(1);
});

test('the console keeps its size while it has the room, then the width of the window', () => {
  expect(barFit(1920, zoomFor(1080, 1), UI_ZOOM.consoleW)).toBe(1);
  expect(barFit(3440, zoomFor(1440, 1.25), UI_ZOOM.consoleW)).toBe(1);
  const z = zoomFor(1080, 1.5);
  expect(barFit(1920, z, UI_ZOOM.consoleW) * z * UI_ZOOM.consoleW).toBeCloseTo(1920, 5);
});

test('tiny windows stop shrinking', () => {
  expect(zoomFor(300, 1)).toBe(0.55);
});

test('2× art from about 1.25 device px per HUD px', () => {
  expect(denseArt(1, 1)).toBe(false);
  expect(denseArt(2, 1)).toBe(true);
  expect(denseArt(1, 2)).toBe(true);
  expect(denseArt(1, 1.333)).toBe(true);
  expect(denseArt(1.25, 0.741)).toBe(false);
});
