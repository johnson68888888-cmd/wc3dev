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
