// Vitest: baked occlusion darkens the faces of a narrow gap and leaves open faces bright.

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three/webgpu';
import { expect, it } from 'vitest';
import { bakeAO } from './ao.ts';

it('darkens the inner faces of two close plates, not the outer ones', () => {
  const plate = (x: number): THREE.BufferGeometry => new THREE.BoxGeometry(0.02, 0.6, 0.6, 1, 6, 6).translate(x, 0, 0);
  const g = mergeGeometries([plate(-0.06), plate(0.06)]);
  const n = g.getAttribute('position').count;
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  bakeAO(g);
  const pos = g.getAttribute('position');
  const nrm = g.getAttribute('normal');
  const col = g.getAttribute('color');
  let inner = 0;
  let outer = 0;
  for (let i = 0; i < n; i++) {
    if (Math.abs(nrm.getX(i)) < 0.9 || Math.abs(pos.getY(i)) > 0.2 || Math.abs(pos.getZ(i)) > 0.2) continue;
    const facesIn = Math.sign(nrm.getX(i)) !== Math.sign(pos.getX(i));
    if (facesIn) inner = Math.max(inner, col.getX(i));
    else outer = Math.max(outer, 1 - col.getX(i));
  }
  expect(inner).toBeLessThan(0.75);
  expect(outer).toBeLessThan(0.1);
});
