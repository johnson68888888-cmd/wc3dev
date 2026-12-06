// smoothNormals matches three's computeVertexNormals exactly, indexed and unindexed.
import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { blobGeo, lumpy } from './blob.ts';
import { smoothNormals } from './normals.ts';

const normalsOf = (g: THREE.BufferGeometry): Float32Array =>
  (g.getAttribute('normal') as THREE.BufferAttribute).array as Float32Array;

function both(g: THREE.BufferGeometry): [Float32Array, Float32Array] {
  const ours = g.clone();
  smoothNormals(ours);
  const theirs = g.clone();
  theirs.deleteAttribute('normal');
  theirs.computeVertexNormals();
  return [normalsOf(ours), normalsOf(theirs)];
}

test('indexed: same floats as computeVertexNormals', () => {
  const [ours, theirs] = both(blobGeo(lumpy(1, 1.4, 0.8, 0.2), 24, 16));
  expect(ours).toEqual(theirs);
});

test('unindexed and degenerate triangles: same floats, zero normals stay zero', () => {
  const g = new THREE.TorusKnotGeometry(1, 0.3, 32, 6).toNonIndexed();
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  p.setXYZ(1, p.getX(0), p.getY(0), p.getZ(0));
  const [ours, theirs] = both(g);
  expect(ours).toEqual(theirs);
  expect([...ours.subarray(0, 9)].every((v) => v === 0)).toBe(true);
});
