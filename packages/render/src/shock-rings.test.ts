// ShockRings: a fired ring grows and hides after its life; firing past the pool size reuses the oldest.
import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { ShockRings } from './shock-rings.ts';

describe('ShockRings', () => {
  it('grows a ring over its life, then hides it, reusing the oldest slot', () => {
    const r = new ShockRings(2, { color: [1, 1, 1], blending: THREE.AdditiveBlending, inner: 0.5 });
    const [a, b] = r.group.children as THREE.Mesh[];
    r.fire(1, 0.1, 2, 10, 1);
    r.step(0.5);
    expect(a?.visible).toBe(true);
    expect(a?.position.toArray()).toEqual([1, 0.1, 2]);
    const half = a?.scale.x ?? 0;
    expect(half).toBeGreaterThan(5);
    r.step(0.6);
    expect(a?.visible).toBe(false);
    r.fire(0, 0, 0, 4, 1);
    r.fire(5, 0, 5, 4, 1);
    expect(b?.visible).toBe(true);
    expect(a?.position.x).toBe(5);
  });
});
