// Vitest: yawMatrix matches three's Object3D compose; setInstance writes the instance's slot.
import { BoxGeometry, InstancedMesh, Matrix4, MeshBasicNodeMaterial, Object3D } from 'three/webgpu';
import { expect, test } from 'vitest';
import { setInstance, yawMatrix } from './instance.ts';

function composed(x: number, y: number, z: number, yaw: number, sx: number, sy: number, sz: number): number[] {
  const o = new Object3D();
  o.position.set(x, y, z);
  o.rotation.set(0, yaw, 0);
  o.scale.set(sx, sy, sz);
  o.updateMatrix();
  return o.matrix.elements;
}

test('yawMatrix equals position + Y rotation + scale composed by three', () => {
  const out = new Array<number>(20).fill(9);
  yawMatrix(out, 4, 1, 2, 3, 0.7, 2, 3, 4);
  const want = composed(1, 2, 3, 0.7, 2, 3, 4);
  for (let k = 0; k < 16; k++) expect(out[4 + k]).toBeCloseTo(want[k] as number, 6);
  expect(out.slice(0, 4)).toEqual([9, 9, 9, 9]);
});

test('setInstance writes instance i only; scale defaults to uniform', () => {
  const mesh = new InstancedMesh(new BoxGeometry(), new MeshBasicNodeMaterial(), 3);
  setInstance(mesh, 1, 5, 0, -2, Math.PI / 2, 2);
  const m = new Matrix4();
  mesh.getMatrixAt(1, m);
  const want = composed(5, 0, -2, Math.PI / 2, 2, 2, 2);
  for (let k = 0; k < 16; k++) expect(m.elements[k]).toBeCloseTo(want[k] as number, 6);
  mesh.getMatrixAt(0, m);
  expect(m.equals(new Matrix4())).toBe(true);
});
