// The full camera footprint stays in minimap coordinates at every map size and rotation.
import { describe, expect, it } from 'vitest';
import { MAP_SIZES } from '../data/map.ts';
import { cornerX, cornerY, viewOutline } from './minimap-logic.ts';

describe('minimap camera outline', () => {
  it.each(Object.values(MAP_SIZES))('keeps a view in the northeast of a %d m map at its true position', (n) => {
    const x = n * 0.375;
    const corners = [
      { x: x - 12, z: -x - 8 },
      { x: x + 12, z: -x - 8 },
      { x: x + 8, z: -x + 8 },
      { x: x - 8, z: -x + 8 },
    ];
    const p = viewOutline(corners, n, 300, 1);
    expect(p).toHaveLength(8);
    expect((p[0] + p[2]) / 2).toBeCloseTo(262.5);
    expect((p[1] + p[5]) / 2).toBeCloseTo(37.5);
    expect(p[2] - p[0]).toBeCloseTo((24 * 300) / n);
    expect(p[5] - p[1]).toBeCloseTo((16 * 300) / n);
  });

  it('clips the projected trapezoid at the map boundary, including sloping edges', () => {
    const outline = (left: number, right: number) =>
      viewOutline(
        [
          { x: left, z: -50 },
          { x: right, z: -50 },
          { x: right - 20, z: 50 },
          { x: left + 20, z: 50 },
        ],
        300,
        300,
        1,
      );
    expect(outline(-110, 10)).toEqual([40, 100, 160, 100, 140, 200, 60, 200]);
    expect(outline(-159, -90)).toEqual([1, 100, 60, 100, 40, 200, 11, 200, 1, 150]);
    expect(outline(-250, -180)).toEqual([]);
  });

  it('walks the screen corners clockwise from the top-left', () => {
    const c = [0, 1, 2, 3].map((k) => [cornerX(k, 800), cornerY(k, 600)]);
    expect(c).toEqual([
      [0, 0],
      [800, 0],
      [800, 600],
      [0, 600],
    ]);
  });
});
