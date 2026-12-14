// Decorative rocks per map, off the roads and away from the camp: one instanced mesh plus a coarse shadow caster.
import { hypot, rng } from '@wc3dev/core';
import { blobGeo, lumpy } from '@wc3dev/procgeo';
import { SHADOW_LAYER, showInstances } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { ROCKS } from '../data/terrain.ts';
import { M } from '../render/materials.ts';
import { scene } from '../render/render.ts';
import { foggedMat } from './fog-tex.ts';
import { CAMP, CELL, cellIdx, gBlock, HALF, MAP } from './grid.ts';
import { groundY } from './heights.ts';
import { splatAt } from './splat.ts';

const _dummy = new THREE.Object3D();
const rockShape = lumpy(1, 0.6, 0.9, 0.35, 1.3, 3);
const rockMesh = new THREE.InstancedMesh(blobGeo(rockShape, 12, 8), foggedMat(M.rock), ROCKS.max);
rockMesh.receiveShadow = true;
scene.add(rockMesh);
/** Shadow-only copy on SHADOW_LAYER: a coarser blob (the outline is what counts) sharing the matrices. */
const rockProxy = new THREE.InstancedMesh(blobGeo(rockShape, 7, 5), M.rock, ROCKS.max);
rockProxy.instanceMatrix = rockMesh.instanceMatrix;
rockProxy.castShadow = true;
rockProxy.layers.set(SHADOW_LAYER);
scene.add(rockProxy);
/** Decorative rocks off the roads. */
export function rocksBuild(): void {
  const r = rng(MAP.seed + 5);
  const im = rockMesh;
  const span = 2 * (HALF - ROCKS.edge);
  let n = 0;
  for (let i = 0; i < ROCKS.tries && n < ROCKS.max; i++) {
    const x = (r() - 0.5) * span;
    const z = (r() - 0.5) * span;
    const near = hypot(x - CAMP.x, z - CAMP.z) < ROCKS.campR;
    if (near || splatAt(x, z, 2) > ROCKS.road || gBlock[cellIdx(x, z)] !== CELL.free) continue;
    const s = ROCKS.minSize + r() * r() * ROCKS.sizeRange;
    _dummy.position.set(x, groundY(x, z) - s * ROCKS.sink, z);
    _dummy.rotation.set(r(), r() * 6, r());
    _dummy.scale.setScalar(s);
    _dummy.updateMatrix();
    im.setMatrixAt(n++, _dummy.matrix);
  }
  showInstances(im, n);
  im.computeBoundingSphere();
  showInstances(rockProxy, n);
  rockProxy.computeBoundingSphere();
}
