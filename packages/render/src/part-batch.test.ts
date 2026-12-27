// A repeated model must retain the independent parts and current pose of every active clone.
import * as T from 'three/webgpu';
import { expect, it } from 'vitest';
import { PartBatch } from './part-batch.ts';

function assembly(): T.Group {
  const base = new T.Mesh(new T.BoxGeometry(), new T.MeshStandardMaterial());
  base.castShadow = true;
  base.layers.set(5);
  const yaw = new T.Group();
  const barrel = new T.Mesh(new T.CylinderGeometry(), new T.MeshStandardMaterial());
  barrel.position.z = 3;
  barrel.receiveShadow = true;
  yaw.add(barrel);
  return new T.Group().add(base, yaw);
}

it('combines rigid parts without sharing pose, visibility, illumination, original indices or shadow layers', () => {
  const a = assembly();
  const b = a.clone();
  const src = (a.children[0] as T.Mesh).geometry;
  const index = src.index;
  const low = new T.Uint16BufferAttribute([0, 1, 2], 1);
  const copies = new PartBatch(a, (g) => (g === src ? low : undefined));
  const [base, barrel] = copies.group.children as T.InstancedMesh[];
  expect(base.layers.mask).toBe(a.children[0].layers.mask);
  expect(base.castShadow).toBe(true);
  expect(barrel.receiveShadow).toBe(true);
  a.children[1].visible = false;
  b.position.set(2, 0, 9);
  b.children[1].rotation.y = Math.PI / 2;
  copies.put(a, 0);
  copies.put(b, 2);
  copies.end(true);
  expect(base.count).toBe(2);
  expect(base.geometry.index).toBe(low);
  expect(src.index).toBe(index);
  expect(src.hasAttribute('aPartSignal')).toBe(false);
  expect(barrel.count).toBe(1);
  expect(barrel.geometry.getAttribute('aPartSignal').getX(0)).toBe(2);
  const world = new T.Matrix4();
  barrel.getMatrixAt(0, world);
  expect(new T.Vector3().setFromMatrixPosition(world).toArray()).toEqual([5, 0, 9]);
  b.visible = false;
  copies.put(b, 2);
  copies.put(a, 0);
  copies.end();
  expect(base.count).toBe(1);
  expect(base.geometry.index).toBe(index);
  expect(barrel.visible).toBe(false);
  expect(barrel.count).toBe(0);
});

it('grows past a full page, hides old draws and rejects a clone with different geometry', () => {
  const source = assembly();
  const batch = new PartBatch(source);
  for (let i = 0; i < 145; i++) batch.put(source, i);
  batch.end();
  const meshes = batch.group.children as T.InstancedMesh[];
  expect(meshes.reduce((n, m) => n + m.count, 0)).toBe(290);
  batch.end();
  expect(meshes.every((m) => !m.visible && m.count === 0)).toBe(true);
  expect(() => batch.put(assembly(), 1)).toThrow('rigid template');
});

function machinery(): T.Group {
  const body = new T.BoxGeometry(3, 5, 3);
  const barrel = new T.CylinderGeometry();
  for (const g of [body, barrel]) g.computeTangents();
  const mat = new T.MeshStandardNodeMaterial();
  const base = new T.Mesh(body, mat);
  const caster = new T.Mesh(body.clone(), mat);
  caster.layers.set(1);
  caster.castShadow = true;
  const gun = new T.Mesh(barrel, mat);
  gun.castShadow = true;
  return new T.Group().add(base, gun, caster);
}

it('packs moving joints on one surface with distinct full, distant and casting indices', () => {
  const root = machinery();
  const [base, gun, caster] = root.children as T.Mesh[];
  const lod = new T.Uint16BufferAttribute([0, 1, 2], 1);
  const copies = new PartBatch(root, (g) => (g === base.geometry ? lod : undefined));
  expect(copies.group.children).toHaveLength(2);
  const [main, shade] = copies.group.children as T.Mesh<T.InstancedBufferGeometry>[];
  expect(main.material).not.toBe(base.material);
  expect(shade.layers.mask).toBe(caster.layers.mask);
  expect(main.castShadow).toBe(false);
  expect(shade.castShadow).toBe(true);
  const points = base.geometry.attributes.position.count;
  const gunIndices = gun.geometry.index?.count as number;
  copies.put(root, 0.1);
  gun.visible = false;
  copies.put(root, 0.7);
  copies.end(true);
  expect(main.geometry.getAttribute('aPartSignal').getX(1)).toBeCloseTo(0.7);
  expect(main.geometry.getAttribute('aJoint').getX(points)).toBe(1);
  expect(main.geometry.index?.getX(3)).toBe(points + (gun.geometry.index?.getX(0) ?? 0));
  expect(main.geometry.index?.count).toBe(gunIndices + 3);
  expect(shade.geometry.getAttribute('aJoint').getX(0)).toBe(1);
  expect(shade.geometry.index?.count).toBe(gunIndices + (caster.geometry.index?.count ?? 0));
  for (let i = 0; i < 68; i++) copies.put(root, 0.5);
  copies.end();
  expect(main.geometry.instanceCount).toBe(64);
  expect(main.geometry.index?.count).toBe(gunIndices + (base.geometry.index?.count ?? 0));
  expect(copies.group.children).toHaveLength(4);
  copies.end();
  expect(copies.group.children.every((m) => !m.visible)).toBe(true);
});

it('uses the matching moving pieces in the far shadow, then restores close geometry', () => {
  const root = machinery();
  const [, gun, caster] = root.children as T.Mesh[];
  const lod = new T.Uint16BufferAttribute([0, 1, 2], 1);
  const batch = new PartBatch(root, (g) => (g === gun.geometry ? lod : undefined));
  const [, shade] = batch.group.children as T.Mesh[];
  const detailed = shade.geometry.index;
  batch.put(root, 0);
  batch.end(true);
  expect(shade.geometry.index?.count).toBe(3 + Number(caster.geometry.index?.count));
  expect(shade.geometry.index?.getX(3)).toBe(
    gun.geometry.attributes.position.count + Number(caster.geometry.index?.getX(0)),
  );
  batch.put(root, 0);
  batch.end(false);
  expect(shade.geometry.index).toBe(detailed);
});
