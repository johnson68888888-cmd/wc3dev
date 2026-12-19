// Shadow casters: cells culled finer than their levels switch, and the frustum of everything that can shade the view.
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
