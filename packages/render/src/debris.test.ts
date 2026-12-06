// Debris: chunks fly up, land on y = 0 and vanish; only live chunks are drawn; idle pools stop uploading matrices.
import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { Debris } from './debris.ts';

const m4 = new THREE.Matrix4();
/** Height and uniform scale of drawn chunk `i`. */
function chunk(d: Debris, i: number): { y: number; s: number } {
  const e = d.mesh.getMatrixAt(i, m4).elements;
  return { y: e[13], s: Math.hypot(e[0], e[1], e[2]) };
}

describe('Debris', () => {
  it('throws chunks up, lands them on the ground and then hides', () => {
    let k = 0;
    const d = new Debris(new THREE.BoxGeometry(), new THREE.MeshBasicNodeMaterial(), 4, () => (k++ % 7) / 7);
    expect(d.mesh.visible).toBe(false);
    d.burst(0, 0.3, 0, 2, 6, 0.1, 0.3, 1);
    d.step(0.1);
    expect(d.mesh.count).toBe(2);
    expect(d.mesh.visible).toBe(true);
    expect(chunk(d, 0).y).toBeGreaterThan(0.3);
    for (let i = 0; i < 50; i++) {
      d.step(0.1);
      for (let j = 0; j < d.mesh.count; j++) expect(chunk(d, j).y).toBeGreaterThanOrEqual(chunk(d, j).s * 0.5 - 1e-6);
    }
    expect(d.mesh.count).toBe(0);
    expect(d.mesh.visible).toBe(false);
    const v = d.mesh.instanceMatrix.version;
    d.step(0.1);
    expect(d.mesh.instanceMatrix.version).toBe(v);
  });

  it('draws only the chunks still alive', () => {
    let k = 0;
    const d = new Debris(new THREE.BoxGeometry(), new THREE.MeshBasicNodeMaterial(), 8, () => (k++ % 5) / 5);
    d.burst(0, 0.3, 0, 3, 6, 0.1, 0.3, 0.5);
    d.step(0.1);
    expect(d.mesh.count).toBe(3);
    // lives are 0.5 + [0, 2) s: after 1.5 s some are gone, the rest still drawn first
    for (let i = 0; i < 14; i++) d.step(0.1);
    expect(d.mesh.count).toBeLessThan(3);
    expect(d.mesh.count).toBeGreaterThan(0);
    for (let j = 0; j < d.mesh.count; j++) expect(chunk(d, j).s).toBeGreaterThan(0);
  });
});
