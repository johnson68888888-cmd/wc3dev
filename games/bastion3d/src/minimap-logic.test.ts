// Vitest: minimap pixel <-> world mapping, marker colours and sizes, outline corners.
import { describe, expect, it } from 'vitest';
import { MINIMAP as MM } from './data/view.ts';
import {
  buildingColor,
  buildingMarkerSize,
  campVisible,
  cornerX,
  cornerY,
  markerStart,
  miniToWorld,
  viewCorner,
  worldToMini,
} from './minimap-logic.ts';

const N = 100;
const box = { left: 10, top: 20, width: 200, height: 200 };

describe('minimap mapping', () => {
  it('maps the canvas corners and centre of a click to the map edges and middle', () => {
    const out = { x: 0, z: 0 };
    expect(miniToWorld(10, 20, box, N, out)).toEqual({ x: -50, z: -50 });
    expect(miniToWorld(110, 120, box, N, out)).toEqual({ x: 0, z: 0 });
    expect(miniToWorld(210, 220, box, N, out)).toEqual({ x: 50, z: 50 });
  });

  it('reuses the output object', () => {
    const out = { x: 0, z: 0 };
    expect(miniToWorld(110, 120, box, N, out)).toBe(out);
  });

  it('world to pixels is the inverse of the click mapping', () => {
    const scale = box.width / N;
    const out = miniToWorld(60, 170, box, N, { x: 0, z: 0 });
    expect(worldToMini(out.x, N, scale)).toBeCloseTo(60 - box.left);
    expect(worldToMini(out.z, N, scale)).toBeCloseTo(170 - box.top);
  });

  it('centres a square marker on its world coordinate', () => {
    expect(markerStart(0, 4, N, 2)).toBe(N - 2);
  });

  it('clamps outline corners to the view margin', () => {
    expect(viewCorner(1e6)).toBe(MM.viewClamp);
    expect(viewCorner(-1e6)).toBe(-MM.viewClamp);
    expect(viewCorner(3)).toBe(3);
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

describe('minimap markers', () => {
  it('colours walls by material, the camp centre and other buildings', () => {
    expect(buildingColor('wall', true)).toBe(MM.woodWall);
    expect(buildingColor('swall', true)).toBe(MM.stoneWall);
    expect(buildingColor('cc', false)).toBe(MM.cc);
    expect(buildingColor('house', false)).toBe(MM.building);
  });

  it('never draws a building smaller than a dot', () => {
    expect(buildingMarkerSize(1, 0.1)).toBe(MM.buildingMin);
    expect(buildingMarkerSize(4, 2)).toBe(8);
  });

  it('shows camps until cleared', () => {
    expect(campVisible(3)).toBe(true);
    expect(campVisible(0)).toBe(false);
  });
});
