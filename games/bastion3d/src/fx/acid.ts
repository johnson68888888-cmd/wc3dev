// Three instanced fluid drops per visible spit.

import { setInstance, showInstances } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { SPITTER } from '../data/zombies.ts';
import { scene } from '../render/render.ts';
import { P } from '../units/proj-store.ts';

const acidMesh = new THREE.InstancedMesh(
  new THREE.IcosahedronGeometry(0.136, 1),
  new THREE.MeshStandardNodeMaterial({ color: 0x59370e, emissive: 0x663301, roughness: 0.22 }),
  SPITTER.max * 3,
);
acidMesh.frustumCulled = false;
showInstances(acidMesh, 0);
scene.add(acidMesh);
export function flushAcid(n: number): void {
  showInstances(acidMesh, n);
}
export function drawAcid(i: number, drops: number, x: number, y: number, z: number, t: number): number {
  for (let j = 0; j < 3; j++) {
    const s = 1 - j * 0.36;
    setInstance(
      acidMesh,
      drops + j,
      x - j * 0.32 * (P.x[i] - P.ox[i]),
      y - j * 0.32 * (P.y[i] - P.oy[i]),
      z - j * 0.32 * (P.z[i] - P.oz[i]),
      t * 8,
      s,
      s,
      s,
    );
  }
  return drops + 3;
}
