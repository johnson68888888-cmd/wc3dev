// Mesh ops: instancedGeo copies the source and starts with a defined instance count.
import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { instancedGeo } from './mesh-ops.ts';

test('instancedGeo copies attributes and index and sets instanceCount (a plain copy leaves it undefined)', () => {
  const src = new THREE.PlaneGeometry(1, 1);
  const g = instancedGeo(src);
  expect(g).toBeInstanceOf(THREE.InstancedBufferGeometry);
  expect(g.instanceCount).toBe(0);
  expect(instancedGeo(src, 5).instanceCount).toBe(5);
  expect(g.getAttribute('position').count).toBe(src.getAttribute('position').count);
  expect(g.getAttribute('position')).not.toBe(src.getAttribute('position'));
  expect(g.index?.count).toBe(6);
});
