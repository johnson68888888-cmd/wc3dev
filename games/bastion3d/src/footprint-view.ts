// Footprint decals: one instanced ring buffer of dark ovals that fade in at a step and out over FOOTPRINT.life s.
import { setInstance, uploadItem } from '@wc3dev/render';
import { attribute, smoothstep, uv, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { FOOTPRINT } from './data/footstep.ts';
import { groundY } from './heights.ts';
import { scene } from './render.ts';
import { GU } from './uniforms.ts';

const { max: MAX, life: LIFE } = FOOTPRINT;
const born = new THREE.InstancedBufferAttribute(new Float32Array(MAX).fill(-999), 1);

function material(): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, alphaTest: 0.01 });
  m.polygonOffset = true;
  m.polygonOffsetFactor = -3;
  const age = GU.uTime.sub(attribute<'float'>('aBorn', 'float'));
  const fade = smoothstep(0, FOOTPRINT.fadeIn, age).mul(smoothstep(LIFE - FOOTPRINT.fadeOut, LIFE, age).oneMinus());
  const p = uv().sub(0.5).mul(2);
  const oval = smoothstep(1, 0.6, p.dot(p));
  m.colorNode = vec4(FOOTPRINT.dark, FOOTPRINT.dark, FOOTPRINT.dark, oval.mul(fade).mul(FOOTPRINT.alpha));
  return m;
}

const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
geo.setAttribute('aBorn', born);
const mesh = new THREE.InstancedMesh(geo, material(), MAX);
mesh.frustumCulled = false;
mesh.castShadow = false;
mesh.receiveShadow = false;
mesh.renderOrder = 1;
// hidden until the first print (warmUp still compiles it), then drawn only up to the highest slot used
mesh.visible = false;
scene.add(mesh);
function zeroMatrices(): void {
  const m = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < MAX; i++) mesh.setMatrixAt(i, m);
}
zeroMatrices();

let next = 0;
let right = false;

/** Drops every print (new map / loaded game). */
export function footprintReset(): void {
  next = 0;
  right = false;
  (born.array as Float32Array).fill(-999);
  born.needsUpdate = true;
  zeroMatrices();
  mesh.instanceMatrix.needsUpdate = true;
  mesh.count = 0;
  mesh.visible = false;
}

/** A footprint at (x, z) for a walker heading `yaw`; feet alternate sides. */
export function stampPrint(x: number, z: number, yaw: number, hero: boolean): void {
  const i = next++ % MAX;
  mesh.count = Math.min(next, MAX);
  mesh.visible = true;
  right = !right;
  const k = hero ? FOOTPRINT.heavy : 1;
  const off = (right ? 1 : -1) * FOOTPRINT.side * k;
  const px = x + Math.cos(yaw) * off;
  const pz = z - Math.sin(yaw) * off;
  setInstance(mesh, i, px, groundY(px, pz) + FOOTPRINT.y, pz, yaw, FOOTPRINT.w * k, 1, FOOTPRINT.len * k);
  uploadItem(mesh.instanceMatrix, i);
  (born.array as Float32Array)[i] = GU.uTime.value;
  uploadItem(born, i);
}
