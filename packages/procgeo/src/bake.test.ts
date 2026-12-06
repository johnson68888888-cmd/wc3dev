// bakeStatic: one mesh per material + shadow flags, world transforms baked in, other objects untouched.
import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { bakeStatic } from './bake.ts';

const box = new THREE.BoxGeometry();
const red = new THREE.MeshBasicMaterial();
const blue = new THREE.MeshBasicMaterial();

function mesh(mat: THREE.Material, x: number, cast = true): THREE.Mesh {
  const m = new THREE.Mesh(box, mat);
  m.position.x = x;
  m.castShadow = cast;
  return m;
}

describe('bakeStatic', () => {
  it('merges per material and shadow flag, keeping world positions', () => {
    const root = new THREE.Group();
    const sub = new THREE.Group();
    sub.position.y = 5;
    sub.add(mesh(red, 10));
    root.add(mesh(red, 0), mesh(red, 3, false), mesh(blue, 0), sub);
    const out = bakeStatic(root);
    expect(out).toHaveLength(3);
    const reds = out.find((m) => m.material === red && m.castShadow) as THREE.Mesh;
    expect(reds.geometry.index?.count).toBe((box.index?.count ?? 0) * 2);
    reds.geometry.computeBoundingBox();
    expect(reds.geometry.boundingBox?.max.toArray()).toEqual([10.5, 5.5, 0.5]);
    expect(sub.children).toHaveLength(0);
  });

  it('leaves instanced and hidden meshes in place', () => {
    const root = new THREE.Group();
    const inst = new THREE.InstancedMesh(box, red, 2);
    const hidden = mesh(red, 0);
    hidden.visible = false;
    root.add(inst, hidden, mesh(red, 1));
    bakeStatic(root);
    expect(root.children).toContain(inst);
    expect(root.children).toContain(hidden);
    expect(root.children.filter((c) => c !== inst && c !== hidden)).toHaveLength(1);
  });

  it('stops at moving joints, which are baked on their own', () => {
    const root = new THREE.Group();
    const arm = new THREE.Group();
    arm.add(mesh(red, 0), mesh(red, 1));
    root.add(mesh(red, 0), arm);
    bakeStatic(root, new Set([arm]));
    expect(arm.children).toHaveLength(2);
    expect(bakeStatic(arm)).toHaveLength(1);
    expect(arm.children).toHaveLength(1);
    expect(root.children).toContain(arm);
  });
});
