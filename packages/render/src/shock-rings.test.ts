// ShockRings: a fired ring grows and hides after its life; firing past the pool size reuses the oldest; one instanced
// draw of the live rings only.
import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { ShockRings } from './shock-rings.ts';

const LOOK = { color: [1, 1, 1], blending: THREE.AdditiveBlending, inner: 0.5 } as const;
const at = (r: ShockRings, i: number): number[] => [...r.mesh.instanceMatrix.array.slice(i * 16 + 12, i * 16 + 15)];

describe('ShockRings', () => {
  it('grows a ring over its life, then hides it', () => {
    const r = new ShockRings(2, LOOK);
    expect(r.mesh.visible).toBe(false);
    r.fire(1, 0.1, 2, 10, 1);
    r.step(0.5);
    expect([r.mesh.visible, r.mesh.count]).toEqual([true, 1]);
    expect(at(r, 0).map((v) => Math.round(v * 10) / 10)).toEqual([1, 0.1, 2]);
    expect(r.mesh.instanceMatrix.array[0]).toBeGreaterThan(5);
    r.step(0.6);
    expect(r.mesh.visible).toBe(false);
  });

  it('reuses the oldest ring past the pool size and draws the live ones first', () => {
    const r = new ShockRings(2, LOOK);
    for (const x of [1, 2, 3]) r.fire(x, 0, 0, 4, 1);
    r.step(0.1);
    expect(r.mesh.count).toBe(2);
    expect([at(r, 0)[0], at(r, 1)[0]]).toEqual([3, 2]);
  });
});
