// Shared instanced ring buffer for ground decals (craters, scorch marks, footprints): plane + aBorn, stamp, reset.
import { setInstance, uploadItem } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { scene } from './render.ts';
import { GU } from './uniforms.ts';

export interface DecalRing {
  mesh: THREE.InstancedMesh;
  born: THREE.InstancedBufferAttribute;
  /** Writes slot `slot` (matrix + birth time = now), shows the mesh and grows the drawn count to cover the slot. */
  stamp(slot: number, x: number, y: number, z: number, yaw: number, sx: number, sy: number, sz: number): void;
  /** Hides the mesh and forgets every decal. */
  reset(): void;
}

export function createDecalRing(opts: {
  max: number;
  material: THREE.Material;
  extraAttrs?: Record<string, THREE.InstancedBufferAttribute>;
}): DecalRing {
  const { max, material, extraAttrs } = opts;
  const born = new THREE.InstancedBufferAttribute(new Float32Array(max).fill(-999), 1);
  const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  geo.setAttribute('aBorn', born);
  if (extraAttrs) for (const k of Object.keys(extraAttrs)) geo.setAttribute(k, extraAttrs[k]);
  const mesh = new THREE.InstancedMesh(geo, material, max);
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.renderOrder = 1;
  // hidden until the first stamp (warmUp still compiles it), then drawn only up to the highest slot used
  mesh.visible = false;
  scene.add(mesh);
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const zeroMatrices = (): void => {
    for (let i = 0; i < max; i++) mesh.setMatrixAt(i, zero);
  };
  zeroMatrices();
  // three starts count at max (warmUp draws it all); afterwards it follows the highest slot stamped
  let used = 0;
  return {
    mesh,
    born,
    stamp(slot, x, y, z, yaw, sx, sy, sz) {
      if (slot >= used) used = slot + 1;
      mesh.count = used;
      mesh.visible = true;
      setInstance(mesh, slot, x, y, z, yaw, sx, sy, sz);
      uploadItem(mesh.instanceMatrix, slot);
      (born.array as Float32Array)[slot] = GU.uTime.value;
      uploadItem(born, slot);
    },
    reset() {
      used = 0;
      mesh.visible = false;
      mesh.count = 0;
      (born.array as Float32Array).fill(-999);
      born.needsUpdate = true;
      zeroMatrices();
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
