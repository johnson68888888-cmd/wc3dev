// ModelInstances: one InstancedMesh per (model, part), slots survive removals of other copies, a move
// uploads one copy, buffers grow.
import {
  BoxGeometry,
  type BufferAttribute,
  Euler,
  type InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  Quaternion,
  type Sphere,
  Vector3,
} from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { ModelInstances, type ModelSlot, REFIT_FRAMES } from './model-instances.ts';

const geo = new BoxGeometry();
const wood = new MeshBasicMaterial();
const stone = new MeshBasicMaterial();
const models = new Map([
  [
    'house',
    [
      { geo, mat: wood },
      { geo, mat: stone },
    ],
  ],
  ['tower', [{ geo, mat: stone }]],
]);
const at = (x: number): Matrix4 => new Matrix4().makeTranslation(x, 0, 0);
const xOf = (m: InstancedMesh, i: number): number => m.instanceMatrix.array[i * 16 + 12];
const meshesOf = (mi: ModelInstances, mat: MeshBasicMaterial): InstancedMesh[] =>
  mi.group.children.filter((c) => (c as InstancedMesh).material === mat) as InstancedMesh[];

describe('ModelInstances', () => {
  it('creates every (model, part) mesh up front, hidden while empty', () => {
    const mi = new ModelInstances(models);
    expect(mi.group.children).toHaveLength(3);
    expect(mi.group.children.every((c) => !c.visible)).toBe(true);
    const s = mi.add('tower');
    mi.set(s, at(4));
    const [tower] = meshesOf(mi, stone).filter((m) => m.visible);
    expect(tower?.count).toBe(1);
    expect(xOf(tower as InstancedMesh, 0)).toBe(4);
  });

  it('keeps other slots valid when a copy is removed', () => {
    const mi = new ModelInstances(models);
    const slots = [1, 2, 3].map((x) => {
      const s = mi.add('house');
      mi.set(s, at(x));
      return s;
    });
    mi.remove(slots[0] as (typeof slots)[0]);
    mi.set(slots[2] as (typeof slots)[0], at(9));
    const [m] = meshesOf(mi, wood);
    expect(mi.count('house')).toBe(2);
    expect([xOf(m as InstancedMesh, 0), xOf(m as InstancedMesh, 1)]).toEqual([9, 2]);
  });

  it('grows past its capacity and keeps placed copies', () => {
    const mi = new ModelInstances(models, { capacity: 2 });
    for (let x = 0; x < 5; x++) mi.set(mi.add('tower'), at(x));
    mi.update();
    const towers = mi.group.children.filter((c) => c.visible) as InstancedMesh[];
    expect(towers).toHaveLength(1);
    expect(towers[0]?.count).toBe(5);
    expect([0, 1, 2, 3, 4].map((i) => xOf(towers[0], i))).toEqual([0, 1, 2, 3, 4]);
    expect(towers[0]?.boundingSphere?.center.x).toBeCloseTo(2);
  });
});

describe('ModelInstances shadows', () => {
  it('keeps the vertex inputs and material of an animated single-part shadow', () => {
    const shadow = new BoxGeometry();
    const moving = new Map([['flag', [{ geo, mat: wood, shadow, shadowMaterial: stone }]]]);
    const mi = new ModelInstances(moving, { shadowLayer: 1 });
    const [caster] = meshesOf(mi, stone);
    expect(caster.castShadow).toBe(true);
    expect(caster.geometry).toBe(shadow);
    expect(caster.layers.mask).toBe(2);
    expect(meshesOf(mi, wood)[0].castShadow).toBe(false);
  });

  it('casts each model shadow with one merged proxy on the shadow layer', () => {
    const mi = new ModelInstances(models, { shadowLayer: 1 });
    const meshes = mi.group.children as InstancedMesh[];
    const proxies = meshes.filter((m) => m.castShadow);
    expect(meshes).toHaveLength(5);
    expect(proxies).toHaveLength(2);
    expect(proxies[0]?.layers.mask).toBe(2);
    expect(proxies[0]?.geometry.getAttribute('position').count).toBe(2 * geo.getAttribute('position').count);
    // a plain shared material: the parts' may read attributes the position-only proxy lacks
    expect(proxies[0]?.material).toBe(proxies[1]?.material);
    expect(meshes.some((m) => m.material === proxies[0]?.material && !m.castShadow)).toBe(false);
    expect(meshes.filter((m) => m.layers.mask === 1).every((m) => m.receiveShadow)).toBe(true);
    mi.set(mi.add('house'), at(7));
    expect(xOf(proxies[0], 0)).toBe(7);
  });
});

describe('ModelInstances growth', () => {
  it('uploads only the moved copy', () => {
    const mi = new ModelInstances(models);
    const slots = [1, 2, 3].map(() => mi.add('house'));
    for (const m of meshesOf(mi, wood)) m.instanceMatrix.clearUpdateRanges();
    mi.set(slots[1] as (typeof slots)[0], at(5));
    mi.set(slots[1] as (typeof slots)[0], at(5));
    expect(meshesOf(mi, wood).map((m) => m.instanceMatrix.updateRanges)).toEqual([[{ start: 16, count: 16 }]]);
  });

  it('disposes outgrown meshes only after the frame that draws their replacements', () => {
    const mi = new ModelInstances(models, { capacity: 1 });
    mi.add('tower');
    const [old] = meshesOf(mi, stone).filter((m) => m.visible);
    let disposed = 0;
    old?.addEventListener('dispose', () => disposed++);
    mi.add('tower');
    expect(old?.parent).toBeNull();
    mi.update(); // this frame draws the new mesh: the old one keeps the pipeline in use
    expect(disposed).toBe(0);
    mi.update();
    expect(disposed).toBe(1);
  });
});

describe('ModelInstances per-instance floats', () => {
  const cutOf = (m: InstancedMesh): ArrayLike<number> => m.geometry.getAttribute('cut').array;
  it('gives every part of a model one shared attribute, leaving the source geometry alone', () => {
    const mi = new ModelInstances(models, { floats: ['cut'] });
    const [a, b] = mi.group.children.filter((c) => (c as InstancedMesh).count !== undefined) as InstancedMesh[];
    expect(a?.geometry.getAttribute('cut')).toBe(b?.geometry.getAttribute('cut'));
    expect(a?.geometry.getAttribute('position')).toBe(geo.getAttribute('position'));
    expect(geo.getAttribute('cut')).toBeUndefined();
  });

  it('sets, uploads and follows copies through removals and growth', () => {
    const mi = new ModelInstances(models, { capacity: 2, floats: ['cut'] });
    const slots = [1, 2, 3].map((v) => {
      const s = mi.add('tower');
      mi.setFloat(s, 'cut', v);
      return s;
    });
    const live = (): InstancedMesh => meshesOf(mi, stone).filter((m) => m.visible)[0] as InstancedMesh;
    expect(Array.from(cutOf(live())).slice(0, 3)).toEqual([1, 2, 3]);
    mi.remove(slots[0] as (typeof slots)[0]);
    expect(Array.from(cutOf(live())).slice(0, 2)).toEqual([3, 2]);
    const attr = live().geometry.getAttribute('cut') as BufferAttribute;
    attr.clearUpdateRanges();
    mi.setFloat(slots[1] as (typeof slots)[0], 'cut', 2);
    expect(attr.updateRanges).toEqual([]);
    mi.setFloat(slots[2] as (typeof slots)[0], 'cut', 0.1);
    expect(attr.updateRanges).toEqual([{ start: 0, count: 1 }]);
    expect(mi.add('tower')).toBeDefined();
    expect(cutOf(live())[2]).toBe(0);
  });

  it('rejects unknown floats', () => {
    const mi = new ModelInstances(models, { floats: ['cut'] });
    expect(() => mi.setFloat(mi.add('tower'), 'height', 1)).toThrow(/height/);
  });
});

describe('ModelInstances culling bounds', () => {
  // the copy's geometry sphere lies in the mesh's culling sphere (zero-scale copies draw nothing)
  const inside = (m: InstancedMesh, i: number): boolean => {
    m.geometry.computeBoundingSphere();
    const s = (m.geometry.boundingSphere as Sphere)
      .clone()
      .applyMatrix4(new Matrix4().fromArray(m.instanceMatrix.array, i * 16));
    const b = m.boundingSphere as Sphere;
    return s.radius === 0 || s.center.distanceTo(b.center) + s.radius <= b.radius + 1e-4;
  };
  const outside = (mi: ModelInstances): number => {
    let n = 0;
    for (const m of mi.group.children as InstancedMesh[]) for (let i = 0; i < m.count; i++) n += +!inside(m, i);
    return n;
  };
  let seed = 7;
  const rnd = (): number => {
    seed = (seed * 16807) % 2147483647;
    return (seed / 2147483647) * 2 - 1;
  };
  // turned, scaled (zero now and then: hidden) and moved anywhere in a 120 x 120 area
  const randomMatrix = (hide: boolean): Matrix4 => {
    const q = new Quaternion().setFromEuler(new Euler(rnd() * 3, rnd() * 3, 0));
    const scale = new Vector3().setScalar(hide ? 0 : 1 + rnd() * 0.8);
    return new Matrix4().compose(new Vector3(rnd() * 60, rnd() * 5, rnd() * 60), q, scale);
  };
  it('keeps every moved copy inside its batch sphere after update()', () => {
    const mi = new ModelInstances(models, { capacity: 2 });
    const slots = [...Array(12)].map((_, k) => mi.add(k % 3 ? 'house' : 'tower'));
    let bad = 0;
    for (let frame = 0; frame < 300; frame++) {
      for (let n = 0; n < 4; n++)
        mi.set(slots[Math.floor((rnd() + 1) * 6) % 12] as ModelSlot, randomMatrix(frame % 50 === 0));
      mi.update();
      bad += outside(mi);
    }
    expect(bad).toBe(0);
  });

  it('refits a sphere grown by a far move within REFIT_FRAMES updates', () => {
    const mi = new ModelInstances(models);
    const [a, b] = [mi.add('tower'), mi.add('tower')] as const;
    mi.set(a, at(0));
    mi.set(b, at(2));
    mi.update();
    const tower = meshesOf(mi, stone).find((m) => m.visible) as InstancedMesh;
    const tight = (tower.boundingSphere as Sphere).radius;
    mi.set(b, at(200));
    expect(inside(tower, 1)).toBe(true);
    mi.set(b, at(2));
    for (let k = 0; k < REFIT_FRAMES; k++) mi.update();
    expect((tower.boundingSphere as Sphere).radius).toBeCloseTo(tight);
  });
});
