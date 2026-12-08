// Ground light pools: one additive warm disc per lit flame (flames.ts), so every fire lights the ground around it at
// night however many there are (the point-light pool covers only the nearest few). Rows are rewritten only when the
// flames change; the brightness follows the night look. Soldier torch pools (soldier-torch.ts) sit after the flame rows
// and are rewritten only when one moved or the count changed.
import { setInstance, showInstances } from '@wc3dev/render';
import { float, uniform, uv, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { TORCH } from './data/torch.ts';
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
const lightPool = new THREE.InstancedMesh(geo, poolMat(), FLAMES.max + TORCH.max);
lightPool.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array((FLAMES.max + TORCH.max) * 3), 3);
lightPool.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
lightPool.frustumCulled = false;
lightPool.renderOrder = 1;
scene.add(lightPool);
const tint = new THREE.Color(FLAMES.color);
/** Flame rows, then torch rows (nt) after them. */
let n = 0;
let nt = 0;
showInstances(lightPool, 0);

/** Clears the rows before poolPush calls. */
export function poolBegin(): void {
  n = 0;
}
/** Adds a pool under a flame of size s at (x, z). */
export function poolPush(x: number, z: number, s: number): void {
  if (n >= FLAMES.max) return;
  row(n++, x, z, s);
}
function row(i: number, x: number, z: number, s: number): void {
  const r = Math.min(P.maxR, P.radius * s);
  setInstance(lightPool, i, x, groundY(x, z) + P.y, z, 0, r, 1, r);
  const k = Math.min(P.maxStrength, s);
  lightPool.instanceColor?.setXYZ(i, tint.r * k, tint.g * k, tint.b * k);
}
/** Draws and uploads (matrices and colours) the rows pushed since poolBegin; the torch rows move behind them. */
export function poolEnd(): void {
  syncTorches();
  showInstances(lightPool, n + nt);
  show();
}

/** Torch pools: x, z, s per slot of the last torchEnd (the rows hold exactly these). */
const tc = new Float64Array(TORCH.max * 3);
let tn = 0;
let tMoved = false;
/** Starts a torch pass: torchPush calls follow, in slot order. */
export function torchBegin(): void {
  tn = 0;
  tMoved = false;
}
/** Torch pool for slot tn at (x, z), size s; only a slot that differs from last pass is marked for rewrite. */
export function torchPush(x: number, z: number, s: number): void {
  if (tn >= TORCH.max) return;
  const o = tn++ * 3;
  if (tc[o] === x && tc[o + 1] === z && tc[o + 2] === s) return;
  tc[o] = x;
  tc[o + 1] = z;
  tc[o + 2] = s;
  tMoved = true;
}
/** Ends the pass: rewrites and uploads the rows only if a torch moved or the count changed. */
export function torchEnd(): void {
  if (!tMoved && tn === nt) return;
  nt = tn;
  syncTorches();
  showInstances(lightPool, n + nt);
  show();
}
function syncTorches(): void {
  for (let i = 0; i < nt; i++) row(n + i, tc[i * 3], tc[i * 3 + 1], tc[i * 3 + 2]);
}

/** Night look 0 (day) .. 1 (night): pool brightness; hidden while it is 0. */
export function lightPoolLook(night: number): void {
  uLight.value = P.night * night;
  show();
}
function show(): void {
  lightPool.visible = n + nt > 0 && uLight.value > 0;
}

/** Pool rows drawn (flames + torches), the torch rows among them, and the brightness (tests). */
export const lightPoolState = (): { count: number; torches: number; light: number } => ({
  count: n + nt,
  torches: nt,
  light: uLight.value,
});
