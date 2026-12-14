// Vitest: the minimap fog layer (one pixel per vision cell) is cached per visionVer and fog on/off; a redraw at the
// same key, at any minimap size, is one drawImage.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_MAP } from '../data/map.ts';
import { newGame } from '../sim/game.ts';
import { MAP, N } from '../world/grid.ts';
import { visionUpdate, vVisible } from '../world/vision.ts';
import { drawFog, fogCache, fogForget } from './minimap-draw.ts';

const SIZE = 200;
let rects = 0;
let images = 0;

class CountPath {
  rect(): void {
    rects++;
  }
}

const ctx = (): CanvasRenderingContext2D =>
  new Proxy({} as CanvasRenderingContext2D, {
    get: (_t, name: string) => () => {
      if (name === 'drawImage') images++;
    },
    set: () => true,
  });

const newCanvas = (): HTMLCanvasElement => ({ width: 0, height: 0, getContext: ctx }) as unknown as HTMLCanvasElement;

describe('minimap fog cache', () => {
  beforeEach(() => {
    vi.stubGlobal('Path2D', CountPath);
    newGame(1, 1, { ...DEFAULT_MAP, fog: 'on' });
    rects = 0;
    images = 0;
  });
  afterEach(() => vi.unstubAllGlobals());

  it('scans the vision grid once for two draws at the same visionVer', () => {
    const c = fogCache();
    drawFog(ctx(), c, SIZE, newCanvas);
    const scanned = rects;
    expect(scanned).toBeGreaterThan(0);
    drawFog(ctx(), c, SIZE, newCanvas);
    expect(rects).toBe(scanned);
    expect(images).toBe(2);
  });

  it('repaints on a new visionVer or after a forget, and only rescales for a new size', () => {
    const c = fogCache();
    drawFog(ctx(), c, SIZE, newCanvas);
    const once = rects;
    vVisible[0] ^= 1; // a refresh that finds the grid changed
    visionUpdate();
    drawFog(ctx(), c, SIZE, newCanvas);
    expect(rects).toBeGreaterThan(once);
    const twice = rects;
    drawFog(ctx(), c, SIZE * 2, newCanvas);
    expect(rects).toBe(twice);
    fogForget(c);
    drawFog(ctx(), c, SIZE * 2, newCanvas);
    expect(rects).toBeGreaterThan(twice);
  });

  it('draws nothing while fog of war is off', () => {
    MAP.fog = 'off';
    drawFog(ctx(), fogCache(), SIZE, newCanvas);
    expect([rects, images]).toEqual([0, 0]);
    expect(N).toBeGreaterThan(0);
  });
});
