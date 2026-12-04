// InstanceCells: grouping by cell, per-cell LOD switch by eye distance, colours and shadow flags carried over.
import { BoxGeometry, Color, type InstancedMesh, Matrix4, MeshBasicMaterial } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { InstanceCells } from './cells.ts';

const geo = new BoxGeometry();
const mat = new MeshBasicMaterial();
const at = (x: number, z: number): Matrix4 => new Matrix4().makeTranslation(x, 0, z);
const meshes = (c: InstanceCells): InstancedMesh[] => c.group.children as InstancedMesh[];

describe('InstanceCells', () => {
  const levels = [
    { parts: [{ geo, mat }], until: 30, castShadow: true },
    { parts: [{ geo, mat }], until: Infinity },
  ];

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
  });

  it('carries instance colours', () => {
    const red = new Color(1, 0, 0);
    const c = new InstanceCells(levels.slice(0, 1), [at(0, 0)], [red], { size: 10 });
    const out = new Color();
    (meshes(c)[0] as InstancedMesh).getColorAt(0, out);
    expect(out.equals(red)).toBe(true);
  });
});
