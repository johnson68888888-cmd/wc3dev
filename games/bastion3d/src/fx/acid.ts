// Shared instanced trail for acid and holy bolts.

import { setInstance, showInstances, whiteCopies } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { SPITTER } from '../data/zombies.ts';
import { prop } from '../render/prop.ts';
import { scene } from '../render/render.ts';
import { P } from '../units/proj-store.ts';

const drop = prop('acidGlob', 0.272);
function trail(color: number, emissive: THREE.Color, capacity: number): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(
    drop.geo,
    new THREE.MeshStandardNodeMaterial({ map: drop.mat.map, color, emissive, roughness: 0.22 }),
    capacity * 3,
  );
  whiteCopies(mesh).receiveShadow = true;
  mesh.frustumCulled = false;
  showInstances(mesh, 0);
  scene.add(mesh);
  return mesh;
}
const holy = trail(0xffdb89, new THREE.Color(2.3, 1.42, 0.34), 128);
const acid = trail(0xbaf265, new THREE.Color(0x568a0d), SPITTER.max);
let light = 0;
let venom = 0;
export function flushAcid(): void {
  showInstances(holy, light);
  showInstances(acid, venom);
  light = 0;
  venom = 0;
}
export function drawAcid(i: number, x: number, y: number, z: number, t: number): void {
  const friendly = P.own[i] >= 0;
  const mesh = friendly ? holy : acid;
  const drops = friendly ? light : venom;
  if (drops + 3 > mesh.instanceMatrix.count) return;
  if (friendly) light += 3;
  else venom += 3;
  for (let j = 0; j < 3; j++) {
    const s = 1 - j * 0.36;
    setInstance(
      mesh,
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
}
