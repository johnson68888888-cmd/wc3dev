// Flames: pushed flames fill the instanced batch for one frame, face the eye, overflow is dropped.
import { uniform } from 'three/tsl';
import { Matrix4, Vector3 } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { Flames } from './flames.ts';

const eye = new Vector3(0, 0, 10);

describe('Flames', () => {
  it('draws the flames pushed since the last end, facing the eye', () => {
    const f = new Flames(uniform(0), 2, 1, 2);
    f.push(1, 2, 3, 0.5, 7, eye);
    f.push(4, 0, 0, 1, 9, eye, 0.3);
    f.push(9, 9, 9, 1, 1, eye);
    f.end();
    expect(f.mesh.count).toBe(2);
    const m = new Matrix4();
    f.mesh.getMatrixAt(0, m);
    const p = new Vector3(0, 0, 1).applyMatrix4(m.clone().setPosition(0, 0, 0));
    expect(new Vector3().setFromMatrixPosition(m).toArray()).toEqual([1, 2, 3]);
    expect(p.length()).toBeCloseTo(0.5);
    expect(p.x).toBeCloseTo((0.5 * (0 - 1)) / Math.hypot(1, 7));
    expect(f.mesh.geometry.getAttribute('aSeed').getX(1)).toBe(9);
    expect(f.mesh.geometry.getAttribute('aSeed').getY(0)).toBe(1);
    expect(f.mesh.geometry.getAttribute('aSeed').getY(1)).toBeCloseTo(0.3);
    f.end();
    expect(f.mesh.count).toBe(0);
  });
});
