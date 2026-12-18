// Decal batch: every kind shares one mesh and material; stamp writes the kind's slot range, grows the drawn count and
// shows the mesh; reset clears only its own kind.

import { vec4 } from 'three/tsl';
import { describe, expect, it, vi } from 'vitest';
import { SPITTER } from '../data/zombies.ts';

vi.mock('../render/render.ts', async () => {
  const T = await import('three/webgpu');
  return { scene: new T.Scene() };
});

const { scene } = await import('../render/render.ts');
const { GU } = await import('../render/uniforms.ts');
const { createDecalRing, DECALS } = await import('./decal-ring.ts');
const { CRATER } = await import('../data/crater.ts');
const { IMPACT } = await import('../data/fx.ts');
const { FOOTPRINT } = await import('../data/footstep.ts');
const { SCORCH } = await import('../data/scorch.ts');

const { mesh, born, base } = DECALS;
const total = SCORCH.max + SPITTER.stains + IMPACT.decal.max + FOOTPRINT.max + CRATER.max;
const flat = () => vec4(1);

describe('decal batch', () => {
  it('starts hidden, empty and in the scene with a slot per decal of every kind', () => {
    expect(mesh.visible).toBe(false);
    expect(scene.children).toContain(mesh);
    expect(mesh.frustumCulled).toBe(false);
    expect(born.count).toBe(total);
    expect(born.array.every((v) => v === -999)).toBe(true);
    expect(mesh.geometry.getAttribute('aBorn')).toBe(born);
  });

  it('kinds share the material; stamp writes the kind range, covers it and records the birth time', () => {
    const mat = mesh.material;
    const scorch = createDecalRing('scorch', flat);
    const blood = createDecalRing('blood', flat);
    expect(mesh.material).toBe(mat);
    GU.uTime.value = 12.5;
    scorch.stamp(0, 1, 2, 3, 0, 2, 1, 2);
    expect(mesh.visible).toBe(true);
    expect(mesh.count).toBe(1);
    expect(born.array[base.scorch]).toBe(12.5);
    blood.stamp(2, 4, 5, 6, 0, 1, 1, 1);
    const i = base.blood + 2;
    expect(mesh.count).toBe(i + 1);
    expect(born.array[i]).toBe(12.5);
    expect(Array.from(mesh.instanceMatrix.array.slice(i * 16 + 12, i * 16 + 15))).toEqual([4, 5, 6]);
    blood.stamp(1, 0, 0, 0, 0, 1, 1, 1);
    expect(mesh.count).toBe(i + 1);

    blood.reset();
    expect(mesh.count).toBe(1);
    expect(born.array[i]).toBe(-999);
    expect(born.array[base.scorch]).toBe(12.5);
    expect(mesh.instanceMatrix.array[i * 16]).toBe(0);
    expect(mesh.instanceMatrix.array[i * 16 + 12]).toBe(0);
    scorch.reset();
    expect(mesh.visible).toBe(false);
    expect(mesh.count).toBe(0);
  });
});
