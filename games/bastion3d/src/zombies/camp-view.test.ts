// Real Kit camp recipes and instance swaps with a stub scene and empty texture arrays.
import { ModelInstances } from '@wc3dev/render';
import { expect, test, vi } from 'vitest';
import { CAMPS } from '../data/camps.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { gBlock } from '../world/grid.ts';
import { CAMP_MODELS } from './camp-models.ts';

vi.mock('../render/render.ts', async () => ({
  scene: new (await import('three/webgpu')).Scene(),
  stage: { fogLook: { factor: (await import('three/tsl')).float(0) } },
}));
vi.mock('../render/bake.ts', async () => {
  const T = await import('three/webgpu');
  return {
    SURF_NAMES: ['rock', 'timber', 'bark', 'planks', 'bricks', 'plaster', 'thatch', 'shingles', 'cloth'],
    SURF: { alb: new T.DataArrayTexture(), nrm: new T.DataArrayTexture() },
  };
});

const { modelParts } = await import('../buildings/building-models.ts');
const { LAYER_ATTR } = await import('../render/tri-mat.ts');
const { M, SURF_LAYER, SURF_MAT } = await import('../render/materials.ts');
const { campView } = await import('./camp-view.ts');

test('each tier has one building-layout part, only the live variant has emissive vertices', () => {
  const layout = Object.keys(modelParts('cc')[0].geo.attributes).sort();
  expect(CAMP_MODELS).toHaveLength(CAMPS.tiers.length);
  const counts = new Set<number>();
  for (const model of CAMP_MODELS) {
    for (const v of [model.dark, model.lit]) {
      const parts = modelParts(v.key, v.recipe);
      expect(parts).toHaveLength(1);
      const { mat, geo } = parts[0];
      expect(mat).toBe(SURF_MAT);
      expect(Object.keys(geo.attributes).sort()).toEqual(layout);
      const layers = geo.getAttribute(LAYER_ATTR);
      expect(layers.array.includes(SURF_LAYER.get(M.window) ?? -1)).toBe(v === model.lit);
      if (v === model.lit) counts.add(layers.count);
    }
  }
  expect(counts.size).toBe(CAMPS.tiers.length);
});

test('camp instances change only on clear, refill or a replaced map and never occupy cells', () => {
  newGame(1);
  const grid = gBlock.slice();
  const add = vi.spyOn(ModelInstances.prototype, 'add');
  const drop = vi.spyOn(ModelInstances.prototype, 'remove');
  const c = G.camps[0];
  const start = G.camps.length;
  campView();
  expect(add).toHaveBeenCalledTimes(start);
  campView();
  expect(add).toHaveBeenCalledTimes(start);
  c.left = 0;
  campView();
  expect(drop).toHaveBeenCalledTimes(1);
  expect(add).toHaveBeenLastCalledWith(CAMP_MODELS[c.tier].dark.key);
  c.tier = Math.min(c.tier + 1, CAMPS.tiers.length - 1);
  c.left = CAMPS.tiers[c.tier].guards.length + 1;
  campView();
  expect(add).toHaveBeenLastCalledWith(CAMP_MODELS[c.tier].lit.key);
  expect(gBlock).toEqual(grid);
  newGame(1);
  campView();
  expect(drop).toHaveBeenCalledTimes(start + 2);
  expect(add).toHaveBeenCalledTimes(start * 2 + 2);
  vi.restoreAllMocks();
});
