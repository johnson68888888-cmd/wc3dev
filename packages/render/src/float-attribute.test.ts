// Fast attribute copies give the same values as three's per-vertex getters.
import {
  BoxGeometry,
  BufferAttribute,
  Float32BufferAttribute,
  InterleavedBuffer,
  InterleavedBufferAttribute,
  Mesh,
} from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { floatAttribute, worldGeometry } from './float-attribute.ts';

const slow = (a: BufferAttribute | InterleavedBufferAttribute, size = a.itemSize): number[] =>
  Array.from({ length: a.count * size }, (_, k) => Math.fround(a.getComponent(Math.floor(k / size), k % size)));

describe('floatAttribute', () => {
  it('matches getComponent for every type the models use', () => {
    for (const array of [
      new Int8Array([-128, 127, 5, 64, -3, 0]),
      new Uint8Array([0, 255, 5, 64, 3, 128]),
      new Int16Array([-32768, 32767, 5, 640, -3, 0]),
      new Uint16Array([0, 65535, 5, 640, 3, 1]),
      new Float32Array([0.5, -2, 5, 640, -3, 0]),
    ])
      for (const normalized of array instanceof Float32Array ? [false] : [false, true]) {
        const a = new BufferAttribute(array, 3, normalized);
        expect([...floatAttribute(a).array]).toEqual(slow(a));
      }
  });

  it('reads interleaved data and drops the components past `size`', () => {
    const data = new InterleavedBuffer(new Int16Array([1, 2, 3, 99, 4, 5, 6, 99]), 4);
    const a = new InterleavedBufferAttribute(data, 3, 0, true);
    expect([...floatAttribute(a, 2).array]).toEqual(slow(a, 2));
  });
});

it('moves a mesh into world space like applyMatrix4', () => {
  const box = new BoxGeometry(1, 2, 3, 2, 2, 2);
  const tangents = Array.from({ length: box.getAttribute('position').count }, () => [0.6, 0, 0.8, -1]).flat();
  box.setAttribute('tangent', new Float32BufferAttribute(tangents, 4));
  const mesh = new Mesh(box);
  mesh.position.set(3, -1, 2);
  mesh.rotation.set(0.3, 1.1, -0.4);
  mesh.scale.set(2, 0.5, 1);
  mesh.updateMatrixWorld();
  const sizes = { position: 3, normal: 3, uv: 2, tangent: 4 };
  const got = worldGeometry(mesh, sizes);
  const want = box.clone().applyMatrix4(mesh.matrixWorld);
  for (const name of Object.keys(sizes)) {
    const floats = want.getAttribute(name).array;
    for (const [i, v] of Array.from(got.getAttribute(name).array).entries()) expect(v).toBeCloseTo(floats[i], 5);
  }
  expect(got.index).toBe(box.index);
});
