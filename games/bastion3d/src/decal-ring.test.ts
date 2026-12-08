// Decal ring: stamp grows the drawn count and shows the mesh, writes born; reset hides and clears.
import { describe, expect, it, vi } from 'vitest';

vi.mock('./render.ts', async () => {
  const T = await import('three/webgpu');
  return { scene: new T.Scene() };
});

const T = await import('three/webgpu');
const { scene } = await import('./render.ts');
const { GU } = await import('./uniforms.ts');
const { createDecalRing } = await import('./decal-ring.ts');

const make = (max = 4) => createDecalRing({ max, material: new T.MeshBasicMaterial() });

describe('createDecalRing', () => {
  it('starts hidden, empty and in the scene, born = -999', () => {
    const r = make();
    expect(r.mesh.visible).toBe(false);
    expect(scene.children).toContain(r.mesh);
    expect(r.mesh.frustumCulled).toBe(false);
    expect(Array.from(r.born.array)).toEqual([-999, -999, -999, -999]);
    expect(r.mesh.geometry.getAttribute('aBorn')).toBe(r.born);
  });

  it('stamp shows the mesh, covers the highest slot and records the birth time', () => {
    const r = make();
    GU.uTime.value = 12.5;
    r.stamp(0, 1, 2, 3, 0, 2, 1, 2);
    expect(r.mesh.visible).toBe(true);
    expect(r.mesh.count).toBe(1);
    expect(r.born.array[0]).toBe(12.5);
    expect(r.mesh.instanceMatrix.array[12]).toBe(1);
    expect(r.mesh.instanceMatrix.array[13]).toBe(2);
    expect(r.mesh.instanceMatrix.array[14]).toBe(3);
    r.stamp(2, 0, 0, 0, 0, 1, 1, 1);
    expect(r.mesh.count).toBe(3);
    r.stamp(1, 0, 0, 0, 0, 1, 1, 1);
    expect(r.mesh.count).toBe(3);
  });

  it('adds extra attributes to the geometry', () => {
    const seed = new T.InstancedBufferAttribute(new Float32Array(4), 1);
    const r = createDecalRing({ max: 4, material: new T.MeshBasicMaterial(), extraAttrs: { aSeed: seed } });
    expect(r.mesh.geometry.getAttribute('aSeed')).toBe(seed);
  });

  it('reset hides, empties and clears born and matrices', () => {
    const r = make();
    GU.uTime.value = 3;
    r.stamp(0, 1, 2, 3, 0, 1, 1, 1);
    r.stamp(1, 1, 2, 3, 0, 1, 1, 1);
    r.reset();
    expect(r.mesh.visible).toBe(false);
    expect(r.mesh.count).toBe(0);
    expect(Array.from(r.born.array)).toEqual([-999, -999, -999, -999]);
    for (const o of [0, 5, 10, 12, 13, 14, 16, 21, 26, 28, 29, 30]) expect(r.mesh.instanceMatrix.array[o]).toBe(0);
    expect(r.mesh.instanceMatrix.array[12]).toBe(0);
    r.stamp(0, 5, 5, 5, 0, 1, 1, 1);
    expect(r.mesh.count).toBe(1);
  });
});
