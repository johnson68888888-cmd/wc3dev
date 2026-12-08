// Scorch decals: one instanced ring buffer of dark blots stamped under a tree that catches fire; they grow in over the
// burn, stay long after the tree is felled and wear off faster in rain.
import { setInstance, uploadItem } from '@wc3dev/render';
import { attribute, smoothstep, uv, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { SCORCH } from './data/scorch.ts';
import { cellX, cellZ } from './grid.ts';
import { groundY } from './heights.ts';
import { ringSlot } from './present-logic.ts';
import { scene } from './render.ts';
import { GU } from './uniforms.ts';

const { max: MAX, life: LIFE } = SCORCH;
const born = new THREE.InstancedBufferAttribute(new Float32Array(MAX).fill(-999), 1);

function material(): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, alphaTest: 0.01 });
  m.polygonOffset = true;
  m.polygonOffsetFactor = -2;
  const age = GU.uTime.sub(attribute<'float'>('aBorn', 'float')).mul(GU.uWet.mul(SCORCH.rain - 1).add(1));
  const grow = smoothstep(0, SCORCH.grow, age).mul(0.7).add(0.3);
  const fade = smoothstep(LIFE - SCORCH.fadeOut, LIFE, age).oneMinus();
  const p = uv().sub(0.5).mul(2).div(grow);
  const blot = smoothstep(1, 0.35, p.dot(p));
  m.colorNode = vec4(SCORCH.dark, SCORCH.dark, SCORCH.dark, blot.mul(fade).mul(SCORCH.alpha));
  return m;
}

const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
geo.setAttribute('aBorn', born);
const mesh = new THREE.InstancedMesh(geo, material(), MAX);
mesh.frustumCulled = false;
mesh.castShadow = false;
mesh.receiveShadow = false;
mesh.renderOrder = 1;
// hidden until the first mark (warmUp still compiles it), then drawn only up to the highest slot used
mesh.visible = false;
scene.add(mesh);
{
  const m = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < MAX; i++) mesh.setMatrixAt(i, m);
}

let next = 0;

/** Tree cell c caught fire: a scorch mark at its centre. */
export function scorchStamp(c: number): void {
  const i = ringSlot(next++, MAX);
  mesh.count = Math.min(next, MAX);
  mesh.visible = true;
  const x = cellX(c);
  const z = cellZ(c);
  setInstance(mesh, i, x, groundY(x, z) + SCORCH.y, z, 0, SCORCH.r * 2, 1, SCORCH.r * 2);
  uploadItem(mesh.instanceMatrix, i);
  (born.array as Float32Array)[i] = GU.uTime.value;
  uploadItem(born, i);
}

/** New map or loaded save: all marks gone. */
export function scorchReset(): void {
  next = 0;
  mesh.visible = false;
  (born.array as Float32Array).fill(-999);
  born.needsUpdate = true;
}
