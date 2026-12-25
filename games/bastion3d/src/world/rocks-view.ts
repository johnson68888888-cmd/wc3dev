// Decorative rocks per map, off the roads and away from the camp: four shared instanced stone meshes.
import { hypot, rng } from '@wc3dev/core';
import { SHADOW_LAYER, showInstances } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { ROCKS } from '../data/terrain.ts';
import { M } from '../render/materials.ts';
import { prop } from '../render/prop.ts';
import { scene } from '../render/render.ts';
import { firMat } from '../trees/fir-glb.ts';
import { soilAt } from './domain-tex.ts';
import { CAMP, CELL, cellIdx, gBlock, HALF, MAP } from './grid.ts';
import { groundY } from './heights.ts';
import { splatAt } from './splat.ts';

const _dummy = new THREE.Object3D();
const rocks = ['scree', 'pebble', 'granite', 'schist'].map((name) => {
  const { geo, mat } = prop(name, 2);
  const surface = firMat(mat.map ?? undefined);
  const mesh = new THREE.InstancedMesh(geo, surface, ROCKS.max);
  // Match the forest instance layout so both use the same pipeline.
  mesh.setColorAt(0, new THREE.Color(1, 1, 1));
  mesh.receiveShadow = true;
  const shadow = new THREE.InstancedMesh(geo, M.rock, ROCKS.max);
  shadow.instanceMatrix = mesh.instanceMatrix;
  shadow.castShadow = true;
  shadow.layers.set(SHADOW_LAYER);
  scene.add(shadow);
  scene.add(mesh);
  return { mesh, shadow };
});
const count = new Uint16Array(rocks.length);
/** Decorative rocks off the roads. */
export function rocksBuild(): void {
  const r = rng(MAP.seed + 5);
  count.fill(0);
  const span = 2 * (HALF - ROCKS.edge);
  let n = 0;
  for (let i = 0; i < ROCKS.tries && n < ROCKS.max; i++) {
    const x = (r() - 0.5) * span;
    const z = (r() - 0.5) * span;
    const near = hypot(x - CAMP.x, z - CAMP.z) < ROCKS.campR;
    if (near || splatAt(x, z, 2) > ROCKS.road || gBlock[cellIdx(x, z)] !== CELL.free) continue;
    if (soilAt(x, z)?.rocks === false) continue;
    const s = ROCKS.minSize + r() * r() * ROCKS.sizeRange;
    _dummy.position.set(x, groundY(x, z) - s * ROCKS.sink, z);
    _dummy.rotation.set(r(), r() * 6, r());
    _dummy.scale.setScalar(s);
    _dummy.updateMatrix();
    const kind = (s > 0.44 ? 2 : 0) + (n++ % 2);
    rocks[kind].mesh.setMatrixAt(count[kind]++, _dummy.matrix);
  }
  for (let i = 0; i < rocks.length; i++) {
    for (const im of [rocks[i].mesh, rocks[i].shadow]) {
      showInstances(im, count[i]);
      im.computeBoundingSphere();
    }
  }
}
