// Verify socket transforms, ornament capacity and recycling of the frame-local batches.
import { type InstancedMesh, Matrix4, Vector3 } from 'three/webgpu';
import { expect, test, vi } from 'vitest';
import { scene } from '../render/render.ts';
import { flushRelics, placeRelic } from './forge-relics.ts';

vi.mock('../render/gltf.ts', () => ({ modelFiles: {} }));
vi.mock('../render/render.ts', async () => ({ scene: new (await import('three/webgpu')).Scene() }));

test('socket ornaments follow the posed frame, batch independently and clear on the next frame', () => {
  const hand = new Matrix4().makeRotationY(Math.PI / 2).setPosition(1, 2, 3);
  const saved = hand.clone();
  placeRelic('blade', hand, 0, 0, 2, 1.1, 0, 0);
  placeRelic('plume', hand, 0, 1, 0, 0, 0, 0);
  for (let i = 0; i < 40; i++) placeRelic('seal', hand, 0, 1, 0, 0.24, 0, 0);
  flushRelics();
  const blade = scene.getObjectByName('bloodBlade') as InstancedMesh;
  expect(blade.count).toBe(1);
  expect((scene.getObjectByName('goldFeather') as InstancedMesh).count).toBe(0);
  const seal = scene.getObjectByName('oathCrystal') as InstancedMesh;
  expect(seal.count).toBe(seal.instanceMatrix.count);
  const result = new Matrix4();
  blade.getMatrixAt(0, result);
  expect(new Vector3().setFromMatrixPosition(result).toArray()).toEqual([3, 2, 3]);
  expect(new Vector3().setFromMatrixScale(result).y).toBeCloseTo(1.1);
  expect(hand).toEqual(saved);
  flushRelics();
  expect(blade.visible).toBe(false);
  expect(seal.count).toBe(0);
});
