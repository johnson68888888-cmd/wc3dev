// Debris: chunks fly up, land on y = 0 and vanish; idle pools hide and stop uploading matrices.
import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { Debris } from './debris.ts';

const m4 = new THREE.Matrix4();
/** Height and uniform scale of chunk `i`. */
function chunk(d: Debris, i: number): { y: number; s: number } {
  const e = d.mesh.getMatrixAt(i, m4).elements;
  return { y: e[13] as number, s: Math.hypot(e[0] as number, e[1] as number, e[2] as number) };
}

describe('Debris', () => {
  it('throws chunks up, lands them on the ground and then hides', () => {
    let k = 0;
    const d = new Debris(new THREE.BoxGeometry(), new THREE.MeshBasicNodeMaterial(), 4, () => (k++ % 7) / 7);
    d.burst(0, 0.3, 0, 2, 6, 0.1, 0.3, 1);
    d.step(0.1);
    expect(chunk(d, 0).y).toBeGreaterThan(0.3);
    expect(chunk(d, 2).s).toBe(0);
    expect(d.mesh.visible).toBe(true);
    for (let i = 0; i < 50; i++) {
      d.step(0.1);
      const c = chunk(d, 1);
      expect(c.y).toBeGreaterThanOrEqual(c.s * 0.5 - 1e-6);
    }
    expect(chunk(d, 0).s).toBe(0);
    expect(d.mesh.visible).toBe(false);
    const v = d.mesh.instanceMatrix.version;
    d.step(0.1);
    expect(d.mesh.instanceMatrix.version).toBe(v);
  });
});
