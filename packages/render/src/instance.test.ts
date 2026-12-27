// Vitest: yaw / aim matrices match three's compose / lookAt; one-slot writes and uploads; showInstances uploads n.
import {
  BoxGeometry,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  type InterleavedBufferAttribute,
  Matrix4,
  Mesh,
  MeshBasicNodeMaterial,
  Object3D,
} from 'three/webgpu';
import { expect, test } from 'vitest';
import { aimMatrix, InstanceRows, setInstance, showInstances, uploadFirst, uploadItem, yawMatrix } from './instance.ts';

test('effect rows share one instance buffer, upload only active entries and reset without a matrix', () => {
  const geo = new InstancedBufferGeometry();
  const mesh = new Mesh(geo, new MeshBasicNodeMaterial());
  const rows = new InstanceRows(geo, 2, { from: 4, to: 3 });
  rows.data.set([10, 20, 30, 0.5, 7, 8, 9], rows.take());
  rows.data.set([0, 1, 2, 0.25, 4, 5, 6], rows.take());
  expect(rows.take()).toBe(-1);
  rows.end(mesh);
  expect(geo.instanceCount).toBe(2);
  const a = geo.attributes.from as InterleavedBufferAttribute;
  const b = geo.attributes.to as InterleavedBufferAttribute;
  expect(a.data).toBe(b.data);
  expect([a.getW(0), b.getZ(1)]).toEqual([0.5, 6]);
  expect(a.data.updateRanges).toEqual([{ start: 0, count: 14 }]);
  expect(rows.take()).toBe(0);
  rows.end(mesh);
  expect(a.data.updateRanges).toEqual([{ start: 0, count: 7 }]);
  rows.end(mesh);
  expect(mesh.visible).toBe(false);
  expect(geo.instanceCount).toBe(0);
  expect(a.data.updateRanges).toHaveLength(0);
});

test('early frame end also publishes the matching matrix prefix on a posed pool', () => {
  const geo = new BoxGeometry();
  const mesh = new InstancedMesh(geo, new MeshBasicNodeMaterial(), 3);
  const rows = new InstanceRows(geo, 3, { seed: 2, tint: 3 });
  rows.take();
  rows.end(mesh);
  expect(mesh.count).toBe(1);
  expect(mesh.instanceMatrix.updateRanges).toEqual([{ start: 0, count: 16 }]);
  rows.end(mesh);
  expect(mesh.visible).toBe(false);
});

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
  for (let k = 0; k < 16; k++) expect(out[4 + k]).toBeCloseTo(want[k], 6);
  expect(out.slice(0, 4)).toEqual([9, 9, 9, 9]);
});

function looked(x: number, y: number, z: number, dx: number, dy: number, dz: number, s: number): number[] {
  const o = new Object3D();
  o.position.set(x, y, z);
  o.lookAt(x + dx, y + dy, z + dz);
  o.scale.setScalar(s);
  o.updateMatrix();
  return o.matrix.elements;
}

test('aimMatrix equals Object3D.lookAt + uniform scale; a zero direction keeps +z', () => {
  const out = new Array<number>(16);
  for (const [dx, dy, dz] of [
    [1, 0.3, -2],
    [-0.2, -1, 0.4],
    [0, 0, -5],
    [3, 0, 0],
  ]) {
    aimMatrix(out, 0, 1, 2, 3, dx, dy, dz, 1.5);
    const want = looked(1, 2, 3, dx, dy, dz, 1.5);
    for (let k = 0; k < 16; k++) expect(out[k]).toBeCloseTo(want[k], 5);
  }
  aimMatrix(out, 0, 1, 2, 3, 0, 0, 0, 2);
  const want = composed(1, 2, 3, 0, 2, 2, 2);
  for (let k = 0; k < 16; k++) expect(out[k]).toBeCloseTo(want[k], 6);
});

test('setInstance writes instance i only; scale defaults to uniform', () => {
  const mesh = new InstancedMesh(new BoxGeometry(), new MeshBasicNodeMaterial(), 3);
  setInstance(mesh, 1, 5, 0, -2, Math.PI / 2, 2);
  const m = new Matrix4();
  mesh.getMatrixAt(1, m);
  const want = composed(5, 0, -2, Math.PI / 2, 2, 2, 2);
  for (let k = 0; k < 16; k++) expect(m.elements[k]).toBeCloseTo(want[k], 6);
  mesh.getMatrixAt(0, m);
  expect(m.equals(new Matrix4())).toBe(true);
});

test('showInstances draws n and uploads only their matrices', () => {
  const mesh = new InstancedMesh(new BoxGeometry(), new MeshBasicNodeMaterial(), 8);
  const v = mesh.instanceMatrix.version;
  showInstances(mesh, 3);
  expect(mesh.count).toBe(3);
  expect(mesh.instanceMatrix.updateRanges).toEqual([{ start: 0, count: 48 }]);
  expect(mesh.instanceMatrix.version).toBe(v + 1);
  expect(mesh.visible).toBe(true);
  showInstances(mesh, 0);
  expect(mesh.instanceMatrix.updateRanges).toEqual([]);
  expect(mesh.instanceMatrix.version).toBe(v + 1);
  // three still issues a draw for count 0
  expect(mesh.visible).toBe(false);
});

test('uploadFirst reuses one range object per attribute', () => {
  const a = new InstancedBufferAttribute(new Float32Array(64), 16);
  uploadFirst(a, 16);
  const r = a.updateRanges[0];
  a.clearUpdateRanges();
  uploadFirst(a, 32);
  expect(a.updateRanges).toEqual([{ start: 0, count: 32 }]);
  expect(a.updateRanges[0]).toBe(r);
});

test('showInstances uploads the instance colours of the n drawn', () => {
  const mesh = new InstancedMesh(new BoxGeometry(), new MeshBasicNodeMaterial(), 8);
  mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(8 * 3), 3);
  showInstances(mesh, 2);
  expect(mesh.instanceColor.updateRanges).toEqual([{ start: 0, count: 6 }]);
});

test('uploadItem marks one item per call and keeps the ranges marked before', () => {
  const a = new InstancedBufferAttribute(new Float32Array(64), 16);
  uploadItem(a, 1);
  uploadItem(a, 3);
  expect(a.updateRanges).toEqual([
    { start: 16, count: 16 },
    { start: 48, count: 16 },
  ]);
  expect(a.version).toBe(2);
});
