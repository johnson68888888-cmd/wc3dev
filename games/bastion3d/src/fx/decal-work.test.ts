// Sparse decals should only submit occupied ranges, even when a crater appears first.
import { vec4 } from 'three/tsl';
import { expect, test, vi } from 'vitest';

vi.mock('../render/render.ts', async () => {
  const T = await import('three/webgpu');
  return { scene: new T.Scene() };
});
const { DECALS, createDecalRing } = await import('./decal-ring.ts');
test('a crater never submits empty earlier pools', () => {
  const crater = createDecalRing('crater', () => vec4(1));
  const blood = createDecalRing('blood', () => vec4(1));
  const { mesh, base } = DECALS;
  crater.stamp(0, 6, 1, 1, 1, 1, 1, 1);
  expect(mesh.count).toBe(1);
  blood.stamp(0, 4, 1, 1, 1, 1, 1, 1);
  expect(mesh.count).toBe(2);
  expect(mesh.instanceMatrix.array[base.crater * 16 + 12]).toBe(6);
  expect(base.blood).toBeLessThan(base.crater);
  blood.reset();
  expect(mesh.count).toBe(1);
  expect(mesh.instanceMatrix.array[12]).toBe(6);
});
