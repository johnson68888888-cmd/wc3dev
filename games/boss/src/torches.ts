// Four brazier torches: pole, iron bowl, glowing coal, camera-facing flame, flickering light and rising embers.
import { noise3 } from '@wc3dev/core';
import { add, blobGeo, joint, lumpy, tubeGeo } from '@wc3dev/procgeo';
import { emit, flameMat } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { TORCH } from './data/fx.ts';
import { FX } from './fx.ts';
import { M } from './mats.ts';
import { camera, scene } from './stage.ts';
import { GU } from './uniforms.ts';

/** x, z, flicker seed */
const SPOTS = [
  [-12, 10.5, 1.3],
  [15, -5, 5.1],
  [3, 16, 8.7],
  [-6, -15, 3.3],
] as const;

const flame = flameMat(GU.uTime);
const flameGeo = new THREE.PlaneGeometry(0.9, 1.5);
const pole = tubeGeo(
  [
    [0, -0.2, 0],
    [0.03, 1.0, 0.02],
    [0, 2.1, 0],
  ],
  (t) => 0.09 - 0.02 * t,
  { tub: 20, rad: 10, lump: 0.12, freq: 5 },
);
const bowl = new THREE.CylinderGeometry(0.34, 0.2, 0.34, 24, 1, true);
const coal = blobGeo(lumpy(0.28, 0.08, 0.28, 0.3, 4), 24, 16);

const torches = SPOTS.map(([x, z, seed]) => {
  const g = joint(scene, [x, 0, z]);
  add(g, pole, M.wood);
  add(g, bowl, M.iron, [0, 2.25, 0]);
  add(g, coal, M.coal, [0, 2.33, 0], [0, 0, 0], 1, false);
  const fl = new THREE.Mesh(flameGeo, flame);
  fl.position.set(0, 3.0, 0);
  g.add(fl);
  const light = new THREE.PointLight(0xff7a2e, TORCH.light, 24, 2);
  light.position.set(0, 2.9, 0);
  g.add(light);
  return { g, fl, light, seed };
});

/** Per frame: face the flames to the camera, flicker the lights, release embers. */
export function stepTorches(dt: number, t: number): void {
  const r = Math.random;
  for (const tc of torches) {
    const wp = tc.g.position;
    tc.fl.rotation.y = Math.atan2(camera.position.x - wp.x, camera.position.z - wp.z);
    tc.light.intensity = TORCH.light * (0.8 + 0.2 * noise3(t * 7, tc.seed, 0) + 0.08 * Math.sin(t * 23 + tc.seed));
    if (r() >= dt * TORCH.emberRate) continue;
    const x = wp.x + (r() - 0.5) * 0.4;
    const z = wp.z + (r() - 0.5) * 0.4;
    emit(FX.embers, x, 2.9, z, (r() - 0.5) * 0.6, 1.2 + r() * 1.6, (r() - 0.5) * 0.6, 2 + r() * 2.5, 0.05 + r() * 0.05);
  }
}
