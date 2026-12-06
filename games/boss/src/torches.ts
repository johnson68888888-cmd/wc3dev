// Four brazier torches: pole, iron bowl, glowing coal, camera-facing flame, flickering light and rising embers.
import { noise3 } from '@wc3dev/core';
import { add, blobGeo, joint, lumpy, tubeGeo } from '@wc3dev/procgeo';
import { Flames, jet } from '@wc3dev/render';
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

const flames = new Flames(GU.uTime, SPOTS.length, TORCH.flameW, TORCH.flameH);
scene.add(flames.mesh);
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
  add(g, bowl, M.iron, [0, TORCH.bowlY, 0]);
  add(g, coal, M.coal, [0, 2.33, 0], [0, 0, 0], 1, false);
  const light = new THREE.PointLight(TORCH.color, TORCH.light, TORCH.range, 2);
  light.position.set(0, TORCH.lightY, 0);
  g.add(light);
  return { g, light, seed };
});

/** Per frame: draw the flames facing the camera, flicker the lights, release embers. */
export function stepTorches(dt: number, t: number): void {
  const r = Math.random;
  const T = TORCH;
  for (const tc of torches) {
    const wp = tc.g.position;
    flames.push(wp.x, wp.y + T.bowlY, wp.z, 1, tc.seed, camera.position);
    const noise = T.flicker * noise3(t * T.flickerHz, tc.seed, 0);
    tc.light.intensity = T.light * (1 - T.flicker + noise + T.wobble * Math.sin(t * T.wobbleHz + tc.seed));
    if (r() >= dt * T.emberRate) continue;
    const x = wp.x + (r() - 0.5) * T.emberArea;
    const z = wp.z + (r() - 0.5) * T.emberArea;
    jet(FX.embers, x, T.lightY, z, 0, 1, 0, 1, T.ember);
  }
  flames.end();
}
