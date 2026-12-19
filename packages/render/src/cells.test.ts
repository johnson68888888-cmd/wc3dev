// InstanceCells: grouping by cell, per-cell LOD switch by eye distance, colours and shadow flags carried over.
import {
  Box3,
  BoxGeometry,
  Color,
  Frustum,
  type InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  OrthographicCamera,
  Vector3,
} from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { instancesBox } from './cell-instances.ts';
import { InstanceCells, SHADOW_LAYER } from './cells.ts';

const geo = new BoxGeometry();
const mat = new MeshBasicMaterial();
const at = (x: number, z: number): Matrix4 => new Matrix4().makeTranslation(x, 0, z);
const meshes = (c: InstanceCells): InstancedMesh[] => c.group.children as InstancedMesh[];
const levels = [
  { parts: [{ geo, mat }], until: 30, castShadow: true },
  { parts: [{ geo, mat }], until: Number.POSITIVE_INFINITY },
];
describe('InstanceCells', () => {
  it('groups instances by cell, one mesh per level and part', () => {
    const m = [at(1, 1), at(2, 3), at(25, 1), at(-5, -5)];
    const c = new InstanceCells(levels, m, null, { size: 10 });
    expect(c.count).toBe(3);
    expect(meshes(c)).toHaveLength(6);
    const hi = meshes(c).filter((x) => x.visible);
    expect(hi.reduce((s, x) => s + x.count, 0)).toBe(4);
    expect(hi.every((x) => x.castShadow)).toBe(true);
  });

  it('switches far cells to the next level and back', () => {
    const c = new InstanceCells(levels, [at(0, 0), at(100, 0)], null, { size: 10 });
    c.update({ x: 0, y: 5, z: 0 });
    const vis = (): number[] => meshes(c).map((x) => (x.visible ? 1 : 0));
    expect(vis()).toEqual([1, 0, 0, 1]);
    c.update({ x: 100, y: 5, z: 0 });
    expect(vis()).toEqual([0, 1, 1, 0]);
    c.update({ x: 100, y: 5, z: 0 }, 1, undefined, 0);
    expect(vis()).toEqual([1, 0, 1, 0]);
  });

  it('pulls switch distances in with a lod factor below 1', () => {
    const c = new InstanceCells(levels, [at(0, 0)], null, { size: 10 });
    c.update({ x: 20, y: 0, z: 0 });
    expect(meshes(c)[0]?.visible).toBe(true);
    c.update({ x: 20, y: 0, z: 0 }, 0.5);
    expect(meshes(c)[0]?.visible).toBe(false);
  });

  it('measures LOD distance to the cell rectangle, not its centre', () => {
    const c = new InstanceCells(levels, [at(0, 0), at(9, 9)], null, { size: 10 });
    c.update({ x: 30, y: 0, z: 0 });
    expect(meshes(c)[0]?.visible).toBe(true);
    c.update({ x: 45, y: 0, z: 0 });
    expect(meshes(c)[0]?.visible).toBe(false);
  });

  it('puts every mesh on the given layer only (shadow-only casters)', () => {
    const casterLevel = [{ parts: [{ geo, mat }], until: Number.POSITIVE_INFINITY, castShadow: true }];
    const c = new InstanceCells(casterLevel, [at(0, 0), at(50, 0)], null, { size: 10, layer: SHADOW_LAYER });
    c.update({ x: 0, y: 0, z: 0 });
    expect(meshes(c)).toHaveLength(2);
    expect(meshes(c).every((m) => m.castShadow && m.visible && m.layers.isEnabled(SHADOW_LAYER))).toBe(true);
    expect(meshes(c).some((m) => m.layers.isEnabled(0))).toBe(false);
  });

  it('carries instance colours', () => {
    const red = new Color(1, 0, 0);
    const c = new InstanceCells(levels.slice(0, 1), [at(0, 0)], [red], { size: 10 });
    const out = new Color();
    (meshes(c)[0] as InstancedMesh).getColorAt(0, out);
    expect(out.equals(red)).toBe(true);
  });
});
it('InstanceCells draws a prefix share per level (scaled by setThin) from one shared matrix buffer', () => {
  const lv = [
    { parts: [{ geo, mat }], until: 30 },
    { parts: [{ geo, mat }], until: Number.POSITIVE_INFINITY, share: 0.25 },
  ];
  const c = new InstanceCells(
    lv,
    Array.from({ length: 8 }, () => at(1, 1)),
    null,
    { size: 10 },
  );
  const [near, far] = meshes(c);
  expect([near?.count, far?.count]).toEqual([8, 2]);
  expect(far?.instanceMatrix).toBe(near?.instanceMatrix);
  c.setThin(0.5);
  expect([near?.count, far?.count]).toEqual([4, 1]);
});

it('InstanceCells gives each cell its own slice of the per-instance attributes', () => {
  const data = [0, 1, 2, 3];
  const c = new InstanceCells(levels.slice(0, 1), [at(1, 1), at(55, 1), at(2, 2), at(56, 2)], null, {
    size: 10,
    attributes: { aTag: { size: 1, data } },
  });
  const tags = meshes(c).map((m) => Array.from(m.geometry.getAttribute('aTag').array));
  expect(tags).toEqual([
    [0, 2],
    [1, 3],
  ]);
  expect(meshes(c)[0]?.geometry.getAttribute('position')).toBe(geo.getAttribute('position'));
});

it('draws variant parts for their own instances only, shared parts for all, and skips empty ones', () => {
  const near = [0, 1, 2].map((variant) => ({ geo, mat, variant }));
  const lv = [
    { parts: near, until: 30 },
    { parts: [{ geo, mat }], until: Number.POSITIVE_INFINITY },
  ];
  const c = new InstanceCells(lv, [at(0, 0), at(1, 0), at(2, 0)], null, {
    size: 10,
    variants: [0, 1, 0],
    attributes: { root: { size: 2, data: [0, 1, 2, 3, 4, 5] } },
  });
  const roots = meshes(c).map((m) => Array.from(m.geometry.getAttribute('root').array).join());
  expect(roots).toEqual(['0,1,4,5', '2,3', '0,1,2,3,4,5']);
  expect(meshes(c).map((x) => x.count)).toEqual([2, 1, 3]);
  c.update({ x: 100, y: 0, z: 0 });
  expect(meshes(c).map((x) => x.visible)).toEqual([false, false, true]);
});

it('hides cells whose box is outside the frustum and shows them again inside it', () => {
  const c = new InstanceCells(levels, [at(0, 0), at(100, 0)], null, { size: 10 });
  const cam = new OrthographicCamera(-20, 20, 20, -20, 1, 100);
  cam.position.set(0, 50, 0);
  cam.lookAt(0, 0, 0);
  cam.updateMatrixWorld();
  const f = new Frustum().setFromProjectionMatrix(
    new Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
  );
  const vis = (): number[] => meshes(c).map((x) => (x.visible ? 1 : 0));
  c.update({ x: 0, y: 5, z: 0 }, 1, [f]);
  expect(vis()).toEqual([1, 0, 0, 0]);
  c.update({ x: 0, y: 5, z: 0 });
  expect(vis()).toEqual([1, 0, 0, 1]);
});

it('bounds instances like Box3.applyMatrix4 per instance (turned, scaled, moved)', () => {
  const part = new Box3(new Vector3(-1, 0, -0.5), new Vector3(1, 3, 0.5));
  const ms = [
    new Matrix4().makeRotationY(0.7).setPosition(5, 1, -2),
    new Matrix4().makeRotationX(0.3).scale(new Vector3(2, 1, 0.5)),
    new Matrix4().makeTranslation(-4, 0, 9),
  ];
  const want = new Box3();
  for (const m of ms) want.union(part.clone().applyMatrix4(m));
  const got = instancesBox(part, [0, 1, 2], ms);
  for (const k of ['min', 'max'] as const)
    for (const a of ['x', 'y', 'z'] as const) expect(got[k][a]).toBeCloseTo(want[k][a], 12);
});

it('dispose frees every mesh and leaves the shared geometry', () => {
  const c = new InstanceCells(levels, [at(0, 0), at(30, 0)], null, { size: 10 });
  const freed: unknown[] = [];
  for (const m of meshes(c)) m.addEventListener('dispose', () => freed.push(m));
  let geoFreed = false;
  geo.addEventListener('dispose', () => {
    geoFreed = true;
  });
  c.dispose();
  expect(freed).toHaveLength(4);
  expect([c.count, c.group.children.length, geoFreed]).toEqual([0, 0, false]);
});

it('skips the cull and LOD pass while eye, lod and frustum are unchanged', () => {
  const c = new InstanceCells(levels, [at(0, 0), at(100, 0), at(0, 100)], null, { size: 10 });
  const cam = new OrthographicCamera(-20, 20, 20, -20, 1, 100);
  cam.position.set(0, 50, 0);
  cam.lookAt(0, 0, 0);
  cam.updateMatrixWorld();
  const f = new Frustum().setFromProjectionMatrix(
    new Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
  );
  let calls = 0;
  const test = f.intersectsBox.bind(f);
  f.intersectsBox = (b) => {
    calls++;
    return test(b);
  };
  const eye = { x: 0, y: 5, z: 0 };
  c.update(eye, 1, [f]);
  expect(calls).toBe(3);
  c.update(eye, 1, [f]);
  expect(calls).toBe(3);
  c.update({ ...eye, x: 1 }, 1, [f]);
  expect(calls).toBe(6);
  c.update({ ...eye, x: 1 }, 0.5, [f]);
  expect(calls).toBe(9);
  // the same eye turning the camera moves the plane normals, not only the constants
  cam.rotation.z += 0.3;
  cam.updateMatrixWorld();
  f.setFromProjectionMatrix(new Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  c.update({ ...eye, x: 1 }, 0.5, [f]);
  expect(calls).toBe(12);
  // dropping the frustum is a change too
  c.update({ ...eye, x: 1 }, 0.5);
  expect(calls).toBe(12);
  expect(meshes(c).map((x) => x.visible)).toEqual([true, false, false, true, false, true]);
});

interface CellView {
  box: Box3;
  rect: { x: number; z: number; hx: number; hz: number };
  meshes: InstancedMesh[][];
}

/** Random matrices with the pre-W-136 string-key grouping as the reference. */
function randomScene(n: number, size: number): { m: Matrix4[]; variants: number[]; ref: number[][] } {
  let s = 12345;
  const rnd = (): number => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const m: Matrix4[] = [];
  const variants: number[] = [];
  for (let i = 0; i < n; i++) {
    m.push(new Matrix4().makeTranslation((rnd() - 0.5) * 400, rnd() * 3, (rnd() - 0.5) * 400));
    variants.push(Math.floor(rnd() * 2));
  }
  const key = (i: number): string => `${Math.floor(m[i].elements[12] / size)},${Math.floor(m[i].elements[14] / size)}`;
  const ref = Object.values(Object.groupBy(m.keys(), key)) as number[][];
  return { m, variants, ref };
}

it('builds the same cells, boxes and mesh counts as the string-key grouping (5000 random matrices)', () => {
  const { m, variants, ref } = randomScene(5000, 20);
  const lv = [
    {
      parts: [
        { geo, mat, variant: 0 },
        { geo, mat, variant: 1 },
      ],
      until: 30,
    },
    { parts: [{ geo, mat }], until: Number.POSITIVE_INFINITY },
  ];
  const attr = new Float32Array(m.length * 2).map((_, i) => i);
  const c = new InstanceCells(lv, m, null, { size: 20, variants, attributes: { w: { size: 2, data: attr } } });
  const cells = (c as unknown as { cells: CellView[] }).cells;
  expect(c.count).toBe(ref.length);
  const unit = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5));
  ref.forEach((ids, ci) => {
    const cell = cells[ci];
    expect(cell.box).toEqual(instancesBox(unit, ids, m));
    const xs = ids.map((id) => m[id].elements[12]);
    const zs = ids.map((id) => m[id].elements[14]);
    const { x, z, hx, hz } = cell.rect;
    expect([x, z, hx, hz]).toEqual([
      (Math.min(...xs) + Math.max(...xs)) / 2,
      (Math.min(...zs) + Math.max(...zs)) / 2,
      (Math.max(...xs) - Math.min(...xs)) / 2,
      (Math.max(...zs) - Math.min(...zs)) / 2,
    ]);
    const v0 = ids.filter((id) => variants[id] === 0).length;
    const v1 = ids.length - v0;
    const counts = cell.meshes.map((ms) => ms.map((x) => x.instanceMatrix.count));
    expect(counts[0]).toEqual([v0, v1].filter((n) => n > 0));
    expect(counts[1]).toEqual([ids.length]);
    // matrices follow instance order
    const last = cell.meshes[1][0];
    expect(last.instanceMatrix.array[12]).toBe(Math.fround(m[ids[0]].elements[12]));
    expect(last.geometry.getAttribute('w').array[0]).toBe(ids[0] * 2);
  });
});

it('builds 60 000 instances within the load budget', () => {
  const n = 60_000;
  let s = 7;
  const m: Matrix4[] = [];
  for (let i = 0; i < n; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const a = s / 4294967296;
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    m.push(at((a - 0.5) * 600, (s / 4294967296 - 0.5) * 600));
  }
  const runs: number[] = [];
  for (let r = 0; r < 3; r++) {
    const t = performance.now();
    const c = new InstanceCells(levels, m, null, { size: 16 });
    runs.push(performance.now() - t);
    c.dispose();
  }
  runs.sort((a, b) => a - b);
  console.log(
    `InstanceCells 60k build: median ${runs[1].toFixed(1)} ms (runs ${runs.map((x) => x.toFixed(1)).join(', ')})`,
  );
  expect(runs[1]).toBeLessThan(1500);
});
