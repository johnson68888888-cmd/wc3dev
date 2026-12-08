// Wall segments: shared palisade / stone geometry and one instanced mesh per type, rebuilt when walls change.

import { rng } from '@wc3dev/core';
import { stakeGeo } from '@wc3dev/kit';
import { beamGeo, merge, roughBox, xf } from '@wc3dev/procgeo';
import { SHADOW_LAYER, setInstance, showInstances } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { BLD } from './buildings.ts';
import { M } from './materials.ts';
import { scene } from './render.ts';

const WALL_MAX = 2000;
type WallKey = 'wall' | 'swall';
const WALL_KEYS: WallKey[] = ['wall', 'swall'];
export const wallGeos: Record<WallKey, THREE.BufferGeometry> = {
  wall: (() => {
    // palisade: five sharpened stakes, two crossing rails
    const R = rng(4);
    const L: THREE.BufferGeometry[] = [];
    for (const [x, z] of [
      [-0.27, -0.27],
      [0.27, -0.27],
      [-0.27, 0.27],
      [0.27, 0.27],
      [0, 0],
    ])
      L.push(
        xf(
          stakeGeo(1.45 + 0.35 * R(), 0.15 + 0.05 * R(), R() * 6, 0.32),
          [x + (R() - 0.5) * 0.06, 0, z + (R() - 0.5) * 0.06],
          [(R() - 0.5) * 0.08, 0, (R() - 0.5) * 0.08],
        ),
      );
    for (const y of [0.55, 1.2]) {
      L.push(beamGeo([-0.51, y, 0.02], [0.51, y, 0.02], 0.08, 0.1, 0));
      L.push(beamGeo([0.02, y + 0.1, -0.51], [0.02, y + 0.1, 0.51], 0.08, 0.1, 0));
    }
    return merge(L);
  })(),
  swall: (() => {
    // three courses of interlocking rough blocks + two merlons
    const R = rng(8);
    const L: THREE.BufferGeometry[] = [];
    const h = 0.5;
    for (let r = 0; r < 3; r++)
      for (const o of [-0.25, 0.25]) {
        const along = r % 2 === 0;
        const p: [number, number, number] = along ? [0, r * h + h / 2, o] : [o, r * h + h / 2, 0];
        L.push(
          xf(roughBox(along ? 1.0 : 0.48, h - 0.025, along ? 0.48 : 1.0, 0.03, 2, R() * 50), p, [
            0,
            (R() - 0.5) * 0.04,
            0,
          ]),
        );
      }
    L.push(
      xf(roughBox(0.45, 0.4, 0.45, 0.03, 2, 5), [-0.24, 1.7, -0.24]),
      xf(roughBox(0.45, 0.4, 0.45, 0.03, 2, 8), [0.25, 1.7, 0.24]),
    );
    return merge(L);
  })(),
};
export const WALL_MAT: Record<WallKey, THREE.Material> = { wall: M.bark, swall: M.rock };
/** Shadow stand-ins: a box per wall type (12 triangles instead of the stakes / blocks). */
const wallProxyGeos: Record<WallKey, THREE.BufferGeometry> = {
  wall: new THREE.BoxGeometry(0.64, 1.7, 0.64).translate(0, 0.85, 0),
  swall: new THREE.BoxGeometry(1, 1.9, 1).translate(0, 0.95, 0),
};
const proxyMat = new THREE.MeshBasicNodeMaterial();
export const wallMeshes = {} as Record<WallKey, THREE.InstancedMesh>;
const wallProxies = {} as Record<WallKey, THREE.InstancedMesh>;
for (const key of WALL_KEYS) {
  const im = new THREE.InstancedMesh(wallGeos[key], WALL_MAT[key], WALL_MAX);
  im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(WALL_MAX * 3).fill(1), 3);
  im.receiveShadow = true;
  showInstances(im, 0);
  scene.add(im);
  wallMeshes[key] = im;
  // shadow-only copy on SHADOW_LAYER sharing the instance matrices
  const px = new THREE.InstancedMesh(wallProxyGeos[key], proxyMat, WALL_MAX);
  px.instanceMatrix = im.instanceMatrix;
  px.castShadow = true;
  px.layers.set(SHADOW_LAYER);
  showInstances(px, 0);
  scene.add(px);
  wallProxies[key] = px;
}
/** Re-places every wall instance: sinks unfinished segments, darkens damaged ones. */
export function wallsRebuild(): void {
  const cnt: Record<WallKey, number> = { wall: 0, swall: 0 };
  for (const b of BLD) {
    if (!b.alive || !b.def.wall) continue;
    const key = b.def.key as WallKey;
    const im = wallMeshes[key];
    const i = cnt[key]++;
    const prog = b.done ? 1 : b.prog;
    const f = b.hp / b.mhp;
    setInstance(im, i, b.x, -(1 - prog) * 1.6, b.z, ((b.cells[0] % 4) * Math.PI) / 2);
    const dk = (0.45 + 0.55 * f) * (b.def.key === 'wall' ? 1.7 : 1.1);
    im.instanceColor?.setXYZ(i, dk, dk * (0.9 + 0.1 * f), dk * (0.85 + 0.15 * f));
  }
  for (const key of WALL_KEYS) {
    const im = wallMeshes[key];
    showInstances(im, cnt[key]);
    im.computeBoundingSphere(); // culled per pass against all placed segments
    const px = wallProxies[key];
    showInstances(px, cnt[key]);
    px.computeBoundingSphere();
  }
}
