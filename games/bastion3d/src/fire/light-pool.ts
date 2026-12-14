// Ground light pools: one warm glow per lit flame (flames.ts), so every fire lights the ground around it at night
// however many there are (the point-light pool covers only the nearest few). One instanced draw of a subdivided disc
// whose vertices follow the terrain (corner-tex.ts); screen blending lets overlapping pools saturate instead of adding
// up. Rows are rewritten only when the flames change; the brightness follows the night look. Soldier torch pools
// (soldier-torch.ts) sit after the flame rows and are rewritten only when one moved or the count changed.
import { uploadFirst } from '@wc3dev/render';
import { attribute, float, mix, positionGeometry, sin, smoothstep, uniform, vec3, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { LIGHT_POOL as P } from '../data/light-pool.ts';
import { TORCH } from '../data/torch.ts';
import { FLAMES } from '../data/view.ts';
import { scene, stage } from '../render/render.ts';
import { GU } from '../render/uniforms.ts';
import { cornerHeight } from '../world/corner-tex.ts';

const ROWS = FLAMES.max + TORCH.max;
/** Brightness now: 0 (day) .. P.night (lightPoolLook). */
const uLight = uniform(0);
/** Per row: centre x, z, radius, strength. */
const aPool = new THREE.InstancedBufferAttribute(new Float32Array(ROWS * 4), 4);
aPool.setUsage(THREE.DynamicDrawUsage);

function poolMat(): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
  // multiplicative additive: dst + src × dst = dst × (1 + src), preserving ground texture contrast & crisp shadows
  m.blending = THREE.CustomBlending;
  m.blendSrc = THREE.DstColorFactor;
  m.blendDst = THREE.OneFactor;
  m.blendSrcAlpha = THREE.ZeroFactor;
  m.blendDstAlpha = THREE.OneFactor;
  m.polygonOffset = true;
  m.polygonOffsetFactor = P.offset;
  const row = attribute<'vec4'>('aPool', 'vec4');
  const xz = positionGeometry.xz.mul(row.z).add(row.xy);
  m.positionNode = vec3(xz.x, cornerHeight(xz).add(P.y), xz.y);
  // (1 - d²)³ / (1 + peak·d²) with subtle per-flame breathing and warm core-to-ember temperature gradient
  const d2 = positionGeometry.xz.dot(positionGeometry.xz);
  const f = float(1).sub(d2).clamp(0, 1);
  const ph = row.x.mul(1.73).add(row.y.mul(2.41));
  const breath = float(1).add(
    sin(GU.uTime.mul(4.6).add(ph))
      .mul(0.6)
      .add(sin(GU.uTime.mul(7.9).add(ph.mul(1.7))).mul(0.4))
      .mul(P.flicker),
  );
  const k = f.mul(f).mul(f).div(d2.mul(P.peak).add(1)).mul(row.w).mul(uLight).mul(breath);
  const tint = mix(uniform(new THREE.Color(P.edgeColor)), uniform(new THREE.Color(P.color)), smoothstep(0.55, 0, d2));
  // fog: false, faded by the fog factor instead: fogging the pool would tint it up to its rim
  m.colorNode = vec4(tint.mul(k).mul(float(1).sub(stage.fogLook.factor)), 1);
  return m;
}

const ring = new THREE.RingGeometry(0, 1, P.segs, P.rings).rotateX(-Math.PI / 2);
const geo = new THREE.InstancedBufferGeometry();
geo.setIndex(ring.getIndex());
geo.setAttribute('position', ring.getAttribute('position'));
geo.setAttribute('aPool', aPool);
geo.instanceCount = 0;
/** The pools, drawn rows 0 .. n + nt. */
const lightPool = new THREE.Mesh(geo, poolMat());
lightPool.frustumCulled = false;
lightPool.renderOrder = 1;
lightPool.visible = false;
scene.add(lightPool);
/** Flame rows, then torch rows (nt) after them. */
let n = 0;
let nt = 0;

/** Clears the rows before poolPush calls. */
export function poolBegin(): void {
  n = 0;
}
/** Radius of the pool under a flame of size s, m. */
export const poolRadius = (s: number): number => Math.min(P.maxR, P.radius * s);
/** Adds a pool under a flame of size s at (x, z), at `share` of its strength (flame-crowd.ts). */
export function poolPush(x: number, z: number, s: number, share = 1): void {
  if (n >= FLAMES.max) return;
  row(n++, x, z, s, share);
}
function row(i: number, x: number, z: number, s: number, share = 1): void {
  aPool.setXYZW(i, x, z, poolRadius(s), Math.min(P.maxStrength, s) * share);
}
/** Draws and uploads the rows pushed since poolBegin; the torch rows move behind them. */
export function poolEnd(): void {
  syncTorches();
  draw();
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
  draw();
}
function draw(): void {
  geo.instanceCount = n + nt;
  uploadFirst(aPool, (n + nt) * 4);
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
