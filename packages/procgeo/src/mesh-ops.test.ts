// Mesh ops: instancedGeo copies the source and starts with a defined instance count; triCount counts drawn triangles.
import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { instancedGeo, tag, tagBy, triCount } from './mesh-ops.ts';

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

test('tag keeps position / normal / index and adds per-vertex colour, part and skin (other attributes dropped)', () => {
  const box = new THREE.BoxGeometry();
  const g = tag(box, 3, [0.1, 0.2, 0.3], 1);
  const n = box.getAttribute('position').count;
  expect(Object.keys(g.attributes).sort()).toEqual(['aPart', 'aSkin', 'color', 'normal', 'position']);
  expect(Array.from(g.getAttribute('position').array)).toEqual(Array.from(box.getAttribute('position').array));
  expect(g.index?.count).toBe(box.index?.count);
  expect(g.getAttribute('aPart').array.every((v) => v === 3)).toBe(true);
  expect(g.getAttribute('aSkin').array.every((v) => v === 1)).toBe(true);
  const col = g.getAttribute('color');
  expect(col.count).toBe(n);
  for (let i = 0; i < n; i++)
    expect([col.getX(i), col.getY(i), col.getZ(i)]).toEqual([Math.fround(0.1), Math.fround(0.2), Math.fround(0.3)]);
  expect(g.getAttribute('position')).not.toBe(box.getAttribute('position'));
});

test('tag welds a non-indexed input and computes normals when missing', () => {
  const g = tag(new THREE.BoxGeometry().toNonIndexed().deleteAttribute('normal'), 0, [1, 1, 1]);
  expect(g.index).not.toBeNull();
  expect(g.getAttribute('normal').count).toBe(g.getAttribute('position').count);
});

test('tagBy reads the returned tuple at once: one scratch array reused per call gives the same colour and skin', () => {
  const src = new THREE.BoxGeometry(1, 1, 1, 2, 2, 2);
  const fresh = tagBy(src, 1, (x, y) => (y > 0 ? [x, 0.5, 0.25, 1] : [0.1, x, 0.2]));
  const out: [number, number, number, number] = [0, 0, 0, 0];
  const reused = tagBy(src, 1, (x, y) => {
    out[0] = y > 0 ? x : 0.1;
    out[1] = y > 0 ? 0.5 : x;
    out[2] = y > 0 ? 0.25 : 0.2;
    out[3] = y > 0 ? 1 : 0;
    return out;
  });
  expect(Array.from(reused.getAttribute('color').array)).toEqual(Array.from(fresh.getAttribute('color').array));
  expect(Array.from(reused.getAttribute('aSkin').array)).toEqual(Array.from(fresh.getAttribute('aSkin').array));
  expect(new Set(fresh.getAttribute('aSkin').array)).toEqual(new Set([0, 1]));
});
