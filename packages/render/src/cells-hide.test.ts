// hideInstance: the instance's row collapses in every level's mesh, the others keep their matrices.
import { BoxGeometry, type InstancedMesh, Matrix4, MeshBasicMaterial } from 'three/webgpu';
import { expect, it } from 'vitest';
import { InstanceCells } from './cells.ts';
import { hideInstance } from './cells-hide.ts';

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
