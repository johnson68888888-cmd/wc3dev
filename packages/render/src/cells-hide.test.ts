// hideInstance: the instance's row collapses in every level's mesh, the others keep their matrices.
import { BoxGeometry, type InstancedMesh, Matrix4, MeshBasicMaterial } from 'three/webgpu';
import { expect, it } from 'vitest';
import { InstanceCells } from './cells.ts';
import { hideInstance, showInstance } from './cells-hide.ts';

it('zeroes one instance in every level and leaves the rest', () => {
  const part = { geo: new BoxGeometry(), mat: new MeshBasicMaterial() };
  const levels = [
    { parts: [part], until: 30 },
    { parts: [part], until: Number.POSITIVE_INFINITY },
  ];
  const m = [1, 2, 3].map((x) => new Matrix4().makeTranslation(x, 0, 0));
  const c = new InstanceCells(levels, m, null, { size: 100 });
  hideInstance(c, 1);
  for (const im of c.group.children as InstancedMesh[]) {
    const a = im.instanceMatrix.array;
    expect([a[12], a[28], a[44]]).toEqual([1, 0, 3]);
    expect(a[5] + a[21]).toBe(1);
  }
});

it('updates the compact variant, shared LODs and reordered far patch once per distinct buffer', () => {
  const part = { geo: new BoxGeometry(), mat: new MeshBasicMaterial() };
  const c = new InstanceCells(
    [
      { parts: [part, { ...part, variant: 1 }], until: 30 },
      { parts: [part], until: Number.POSITIVE_INFINITY },
    ],
    [1, 12, 3, 15, 6].map((x) => new Matrix4().makeTranslation(x, 0, 0)),
    null,
    { size: 10, farSize: 100, variants: [0, 0, 1, 1, 0] },
  );
  const meshes = c.group.children as InstancedMesh[];
  const old = new Map(meshes.map((m) => [m.instanceMatrix, m.instanceMatrix.version]));
  hideInstance(c, 3);
  showInstance(c, 99, new Matrix4());
  hideInstance(c, -1);
  const affected = new Set();
  for (const m of meshes) {
    const ids = m.userData.ids as number[];
    const row = ids.indexOf(3);
    const buf = m.instanceMatrix;
    const writes = row < 0 ? 0 : 1;
    expect(buf.version).toBe(Number(old.get(buf)) + writes);
    if (row < 0) continue;
    affected.add(buf);
    expect(buf.array[row * 16 + 12]).toBe(0);
    expect(buf.updateRanges.at(-1)).toEqual({ start: row * 16, count: 16 });
  }
  expect(affected.size).toBe(3);
  showInstance(c, 3, new Matrix4().makeTranslation(18, 0, 0));
  for (const m of meshes) {
    const row = (m.userData.ids as number[]).indexOf(3);
    if (row >= 0) expect(m.instanceMatrix.array[row * 16 + 12]).toBe(18);
  }
  c.dispose();
});

it('showInstance puts a hidden instance back with a new matrix in every level', () => {
  const part = { geo: new BoxGeometry(), mat: new MeshBasicMaterial() };
  const levels = [
    { parts: [part], until: 30 },
    { parts: [part], until: Number.POSITIVE_INFINITY },
  ];
  const c = new InstanceCells(
    levels,
    [1, 2].map((x) => new Matrix4().makeTranslation(x, 0, 0)),
    null,
    { size: 100 },
  );
  hideInstance(c, 0);
  showInstance(c, 0, new Matrix4().makeScale(2, 2, 2).setPosition(7, 0, 0));
  for (const im of c.group.children as InstancedMesh[]) {
    const a = im.instanceMatrix.array;
    expect([a[0], a[12], a[28]]).toEqual([2, 7, 2]);
  }
});
