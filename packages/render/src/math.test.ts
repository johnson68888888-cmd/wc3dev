// opaque(): the alpha the shadow pass reads is a constant, independent of the colour graph.
import { positionWorld, sin } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { opaque, shadowTexelSize, snapToShadowTexels } from './math.ts';

describe('opaque', () => {
  it('gives a constant 1 for .a and .w, and keeps the colour for .rgb', () => {
    const rgb = sin(positionWorld);
    const c = opaque(rgb);
    for (const a of [c.a, c.w] as unknown as THREE.ConstNode<'float', number>[]) {
      expect(a.isConstNode).toBe(true);
      expect(a.value).toBe(1);
    }
    expect((c.rgb as unknown as THREE.SplitNode).node).toBe(c);
  });
});

describe('snapToShadowTexels', () => {
  const dir = new THREE.Vector3(0.3, 0.8, 0.5).normalize();
  const texel = 0.25;
  const snap = (x: number, y: number, z: number): THREE.Vector3 =>
    snapToShadowTexels(new THREE.Vector3(x, y, z), dir, texel, new THREE.Vector3());
  const lightXY = (p: THREE.Vector3): [number, number] => {
    const m = new THREE.Matrix4().lookAt(dir, new THREE.Vector3(), new THREE.Vector3(0, 1, 0));
    const e = m.elements;
    return [p.x * e[0] + p.y * e[1] + p.z * e[2], p.x * e[4] + p.y * e[5] + p.z * e[6]];
  };

  it('lands on whole texels in light space and keeps the depth', () => {
    const p = new THREE.Vector3(3.37, 1.2, -7.91);
    const s = snap(p.x, p.y, p.z);
    for (const c of lightXY(s)) expect(Math.abs(c / texel - Math.round(c / texel))).toBeLessThan(1e-9);
    expect(s.dot(dir)).toBeCloseTo(p.dot(dir), 9);
  });

  it('keeps the same snapped position for a sub-texel pan', () => {
    const a = snap(10.01, 0, 20.01);
    const dx = new THREE.Vector3(-dir.z, 0, dir.x).normalize().multiplyScalar(texel * 0.2);
    const b = snap(10.01 + dx.x, 0, 20.01 + dx.z);
    expect(b.distanceTo(a)).toBeLessThan(1e-9);
  });

  it('moves by a whole texel once the pan exceeds one', () => {
    const a = snap(0.01, 0, 0.01);
    const dx = new THREE.Vector3(-dir.z, 0, dir.x).normalize().multiplyScalar(texel * 1.1);
    expect(snap(0.01 + dx.x, 0, 0.01 + dx.z).distanceTo(a)).toBeGreaterThan(texel * 0.9);
  });
});

describe('shadowTexelSize', () => {
  it('follows the live camera extent, not the stage default half', () => {
    const stageHalf = 40;
    const liveHalf = 66;
    const map = 2048;
    const texel = shadowTexelSize(-liveHalf, liveHalf, map);
    expect(texel).toBeCloseTo((2 * liveHalf) / map, 12);
    expect(texel).not.toBeCloseTo((2 * stageHalf) / map, 6);
    const dir = new THREE.Vector3(0.3, 0.8, 0.5).normalize();
    const out = snapToShadowTexels(new THREE.Vector3(3.3, 0, 7.1), dir, texel, new THREE.Vector3());
    const m = new THREE.Matrix4().lookAt(dir, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)).elements;
    const lx = out.x * m[0] + out.y * m[1] + out.z * m[2];
    expect(Math.abs(lx / texel - Math.round(lx / texel))).toBeLessThan(1e-9);
  });
});
