// Mesh ops: instancedGeo copies the source and starts with a defined instance count; triCount counts drawn triangles.
import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { instancedGeo, triCount } from './mesh-ops.ts';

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

test('triCount counts indexed and plain geometry, and each drawn instance under an object', () => {
  const box = new THREE.BoxGeometry();
  const root = new THREE.Group();
  root.add(new THREE.Mesh(box), new THREE.Mesh(box.toNonIndexed()));
  const inst = new THREE.InstancedMesh(new THREE.PlaneGeometry(), undefined, 10);
  inst.count = 3;
  root.add(inst);
  expect(triCount(box)).toBe(12);
  expect(triCount(root)).toBe(12 + 12 + 2 * 3);
});
