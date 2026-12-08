// Ground light pools: one additive warm disc per lit flame (flames.ts), so every fire lights the ground around it at
// night however many there are (the point-light pool covers only the nearest few). Rows are rewritten only when the
// flames change; the brightness follows the night look.
import { setInstance, showInstances } from '@wc3dev/render';
import { float, uniform, uv, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { FLAMES, LIGHT_POOL as P } from './data/view.ts';
import { groundY } from './heights.ts';
import { scene } from './render.ts';

/** Brightness now: 0 (day) .. P.night (lightPoolLook). */
const uLight = uniform(0);

function poolMat(): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  m.blending = THREE.AdditiveBlending;
  const fall = float(1).sub(uv().sub(0.5).length().mul(2)).clamp(0, 1);
  const k = fall.mul(fall).mul(uLight);
  m.colorNode = vec4(k, k, k, 1);
  return m;
}

const geo = new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2);
/** The pool discs; instance colour = flame colour × strength. */
const lightPool = new THREE.InstancedMesh(geo, poolMat(), FLAMES.max);
lightPool.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(FLAMES.max * 3), 3);
lightPool.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
lightPool.frustumCulled = false;
lightPool.renderOrder = 1;
scene.add(lightPool);
const tint = new THREE.Color(FLAMES.color);
let n = 0;
showInstances(lightPool, 0);

/** Clears the rows before poolPush calls. */
export function poolBegin(): void {
  n = 0;
}
/** Adds a pool under a flame of size s at (x, z). */
export function poolPush(x: number, z: number, s: number): void {
  if (n >= FLAMES.max) return;
  const r = Math.min(P.maxR, P.radius * s);
  setInstance(lightPool, n, x, groundY(x, z) + P.y, z, 0, r, 1, r);
  const k = Math.min(P.maxStrength, s);
  lightPool.instanceColor?.setXYZ(n, tint.r * k, tint.g * k, tint.b * k);
  n++;
}
/** Draws and uploads (matrices and colours) the rows pushed since poolBegin. */
export function poolEnd(): void {
  showInstances(lightPool, n);
  show();
}

/** Night look 0 (day) .. 1 (night): pool brightness; hidden while it is 0. */
export function lightPoolLook(night: number): void {
  uLight.value = P.night * night;
  show();
}
function show(): void {
  lightPool.visible = n > 0 && uLight.value > 0;
}

/** Pool rows drawn and their brightness (tests). */
export const lightPoolState = (): { count: number; light: number } => ({ count: n, light: uLight.value });
