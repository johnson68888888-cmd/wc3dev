// Cells and squares of other sizes: shadow casters culled finer than their levels switch, the frustum of everything
// that can shade the view, and far cells drawn together.
import {
  Box3,
  BoxGeometry,
  Frustum,
  type InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  PerspectiveCamera,
  Vector3,
} from 'three/webgpu';
import { expect, it } from 'vitest';
import { InstanceCells } from './cells.ts';
import { casterFrustum } from './math.ts';

const parts = [{ geo: new BoxGeometry(), mat: new MeshBasicMaterial() }];
const at = (x: number): Matrix4 => new Matrix4().makeTranslation(x, 0, 0);

it('culls small cells on their own while whole squares switch level together', () => {
  const levels = [
    { parts, until: 30 },
    { parts, until: Number.POSITIVE_INFINITY },
  ];
  const c = new InstanceCells(levels, [at(1), at(31)], null, { size: 10, levelSize: 40 });
  expect(c.count).toBe(2);
  // visible per mesh: near and far level of the cell at 1 m, then of the cell at 31 m
  const shown = (x: number, frusta?: Frustum[]): boolean[] => {
    c.update({ x, y: 0, z: 0 }, 1, frusta);
    return (c.group.children as InstancedMesh[]).map((m) => m.visible);
  };
  expect(shown(1)).toEqual([true, false, true, false]);
  expect(shown(-1000)).toEqual([false, true, false, true]);
  // a camera at 1 m looking down sees only the first cell
  expect(shown(1, [lookingDown(1)])).toEqual([true, false, false, false]);
});

it('draws far neighbours as one mesh, only while all of them in view are at the last level', () => {
  const levels = [
    { parts, until: 30 },
    { parts, until: Number.POSITIVE_INFINITY, share: 0.5 },
  ];
  const m = [1, 2, 3, 4, 11, 12, 13, 14, 95].map(at);
  const c = new InstanceCells(levels, m, null, { size: 10, farSize: 40 });
  // instances per visible mesh
  const drawn = (x: number, frusta?: Frustum[], maxLevel?: number): number[] => {
    c.update({ x, y: 0, z: 0 }, 1, frusta, maxLevel);
    return (c.group.children as InstancedMesh[]).filter((k) => k.visible).map((k) => k.count);
  };
  // near: both cells in full, the lone one at 95 m at its last level (half an instance rounds to 1)
  expect(drawn(1)).toEqual([4, 4, 1]);
  // one near, one far cell: nothing merged
  expect(drawn(-25)).toEqual([4, 2, 1]);
  expect(drawn(-1000)).toEqual([4, 1]);
  expect(drawn(-1000, undefined, 0)).toEqual([4, 4, 1]);
  expect(drawn(-1000, [lookingDown(200)])).toEqual([]);
  // the merged half is half of each cell
  drawn(-1000);
  const far = (c.group.children as InstancedMesh[]).find((k) => k.visible) as InstancedMesh;
  const xs = [0, 1, 2, 3].map((i) => far.instanceMatrix.array[i * 16 + 12]);
  expect(xs.sort((a, b) => a - b)).toEqual([1, 2, 11, 12]);
  c.setThin(0.5);
  expect(far.count).toBe(2);
});

function lookingDown(x: number): Frustum {
  const cam = new PerspectiveCamera(60, 1, 0.1, 100);
  cam.position.set(x, 10, 0);
  cam.lookAt(x, 0, 0);
  cam.updateMatrixWorld();
  return new Frustum().setFromProjectionMatrix(cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse));
}

it('casterFrustum keeps every caster whose shadow falls into the view and drops those beyond its reach', () => {
  const view = lookingDown(0);
  const toLight = new Vector3(1, 1, 0).normalize();
  const casters = casterFrustum(view, toLight, 8, new Frustum());
  const seen = new Vector3();
  for (let i = 0; i < 2000; i++) {
    seen.set((i % 20) - 10, ((i * 7) % 9) - 1, ((i * 13) % 21) - 10);
    if (!view.containsPoint(seen)) continue;
    const up = (i % 9) / Math.SQRT1_2; // a caster up to 8 m higher, along the light
    expect(casters.containsPoint(seen.addScaledVector(toLight, up))).toBe(true);
  }
  const box = (x: number): Box3 => new Box3(new Vector3(x, 0, -1), new Vector3(x + 1, 8, 1));
  expect([view.intersectsBox(box(10)), casters.intersectsBox(box(10)), casters.intersectsBox(box(30))]).toEqual([
    false,
    true,
    false,
  ]);
  // the side away from the light does not grow
  expect(casters.intersectsBox(box(-12))).toBe(false);
});
