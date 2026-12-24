// Real camp instances with geometry stand-ins. The archive tests verify the production GLBs.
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
vi.mock('../render/prop.ts', async () => {
  const { BoxGeometry, MeshStandardMaterial } = await import('three/webgpu');
  return {
    prop: (name: string) => {
      const geo = new BoxGeometry();
      geo.name = name;
      return { geo, mat: new MeshStandardMaterial() };
    },
  };
});
const { campView } = await import('./camp-view.ts');

test('camp tiers load distinct meshes and extinguish without duplicating geometry', () => {
  expect(CAMP_MODELS).toHaveLength(CAMPS.tiers.length);
  expect(CAMP_MODELS.map((m) => m.lit.parts[0].geo.name)).toEqual(['campfire', 'campTotem', 'campAltar']);
  for (const { lit, dark } of CAMP_MODELS) {
    expect(lit.parts[0].geo).toBe(dark.parts[0].geo);
    expect(lit.parts[0].mat.emissive.getHex()).not.toBe(0);
    expect(dark.parts[0].mat.emissive.getHex()).toBe(0);
  }
});

test('camp instances change only on clear, refill or a replaced map and never occupy cells', () => {
  newGame(1);
  const grid = gBlock.slice();
  const add = vi.spyOn(ModelInstances.prototype, 'add');
  const drop = vi.spyOn(ModelInstances.prototype, 'remove');
  const drawn = G.camps.filter((c) => !c.wild);
  const [c] = drawn;
  const start = drawn.length;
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
