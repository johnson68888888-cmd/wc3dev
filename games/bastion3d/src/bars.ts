// Per-frame instanced overlays: projectile arrows, unit health bars (camera-facing) and soft blob shadows.
import { merge, xf } from '@wc3dev/procgeo';
import { setInstance, showInstances, uploadFirst } from '@wc3dev/render';
import { attribute, length, mix, positionGeometry, smoothstep, step, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { P, PROJ_MAX } from './projectiles.ts';
import { camera, scene } from './render.ts';

/** Scratch transform for building instance matrices. */
const _dummy = new THREE.Object3D();

const arrowGeo = merge([
  xf(new THREE.CylinderGeometry(0.018, 0.018, 0.75, 5), [0, 0, 0], [Math.PI / 2, 0, 0]),
  xf(new THREE.ConeGeometry(0.04, 0.12, 5), [0, 0, 0.42], [Math.PI / 2, 0, 0]),
  xf(new THREE.BoxGeometry(0.1, 0.005, 0.14), [0, 0, -0.3]),
]);
const arrowMat = new THREE.MeshStandardNodeMaterial({
  color: new THREE.Color(0.25, 0.17, 0.09),
  roughness: 0.7,
  emissive: new THREE.Color(0.25, 0.12, 0.04),
});
const arrowMesh = new THREE.InstancedMesh(arrowGeo, arrowMat, PROJ_MAX);
arrowMesh.frustumCulled = false;
arrowMesh.count = 0;
scene.add(arrowMesh);

/** Draws every projectile as an arrow along its last step, extrapolated by `a` (loop alpha) so it lands on time. */
export function projView(a: number): void {
  for (let i = 0; i < P.n; i++) {
    const x = P.x[i] as number;
    const y = P.y[i] as number;
    const z = P.z[i] as number;
    const dx = x - (P.ox[i] as number);
    const dy = y - (P.oy[i] as number);
    const dz = z - (P.oz[i] as number);
    _dummy.position.set(x + dx * a, y + dy * a, z + dz * a);
    _dummy.lookAt(x + dx * (a + 1), y + dy * (a + 1), z + dz * (a + 1));
    _dummy.scale.setScalar(P.scale[i] as number);
    _dummy.updateMatrix();
    arrowMesh.setMatrixAt(i, _dummy.matrix);
  }
  showInstances(arrowMesh, P.n);
}

const HPB_MAX = 400;
const BAR_H = 0.16;
const hpAt = new THREE.InstancedBufferAttribute(new Float32Array(HPB_MAX * 4), 4).setUsage(THREE.DynamicDrawUsage);
const hpFill = new THREE.InstancedBufferAttribute(new Float32Array(HPB_MAX), 1).setUsage(THREE.DynamicDrawUsage);
const uRight = uniform(new THREE.Vector3(1, 0, 0));
const uUp = uniform(new THREE.Vector3(0, 1, 0));

/** Bar (x, y, z, width) facing the camera; black border, red-to-green fill, dark remainder. */
function hpMat(): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, depthTest: false, fog: false });
  const at = attribute<'vec4'>('aBar', 'vec4');
  const f = attribute<'float'>('aFill', 'float');
  const p = positionGeometry;
  m.positionNode = at.xyz.add(uRight.mul(p.x.mul(at.w))).add(uUp.mul(p.y.mul(BAR_H)));
  const px = uv().mul(vec2(at.w, BAR_H));
  const edge = step(px.x, 0.03)
    .add(step(at.w.sub(0.03), px.x))
    .add(step(px.y, 0.03))
    .add(step(BAR_H - 0.03, px.y));
  const full = mix(vec3(0.9, 0.15, 0.05), vec3(0.25, 0.85, 0.2), smoothstep(0.25, 0.6, f));
  const col = mix(vec3(0.06, 0.03, 0.03), full, step(uv().x, f));
  m.colorNode = vec4(col.mul(step(edge, 0)), 0.92);
  return m;
}
const hpGeo = new THREE.InstancedBufferGeometry().copy(
  new THREE.PlaneGeometry(1, 1) as THREE.BufferGeometry as THREE.InstancedBufferGeometry,
);
hpGeo.setAttribute('aBar', hpAt);
hpGeo.setAttribute('aFill', hpFill);
const hpMesh = new THREE.Mesh(hpGeo, hpMat());
hpMesh.frustumCulled = false;
hpMesh.renderOrder = 10;
scene.add(hpMesh);
let hpN = 0;
const _z = new THREE.Vector3();
export function hpBegin(): void {
  hpN = 0;
  camera.matrixWorld.extractBasis(uRight.value, uUp.value, _z);
}
export function hpPush(x: number, y: number, z: number, w: number, f: number): void {
  if (hpN >= HPB_MAX) return;
  const a = hpAt.array as Float32Array;
  const o = hpN * 4;
  a[o] = x;
  a[o + 1] = y;
  a[o + 2] = z;
  a[o + 3] = w;
  (hpFill.array as Float32Array)[hpN++] = f;
}
export function hpEnd(): void {
  hpGeo.instanceCount = hpN;
  hpMesh.visible = hpN > 0;
  uploadFirst(hpAt, hpN * 4);
  uploadFirst(hpFill, hpN);
}

/** Soft blob shadows under units (ground them where the shadow map is coarse). */
const BLOB_MAX = 5000;
function blobMat(): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
  const d = length(uv().sub(0.5)).mul(2);
  m.colorNode = vec4(0, 0, 0, smoothstep(0.15, 1, d).oneMinus().mul(0.55));
  return m;
}
const blobMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), blobMat(), BLOB_MAX);
blobMesh.frustumCulled = false;
blobMesh.count = 0;
blobMesh.renderOrder = 1;
scene.add(blobMesh);
let blobN = 0;
export function blobBegin(): void {
  blobN = 0;
}
export function blobPush(x: number, z: number, r: number): void {
  if (blobN >= BLOB_MAX) return;
  setInstance(blobMesh, blobN++, x, 0.04, z, 0, r * 2, 1, r * 2);
}
export function blobEnd(): void {
  showInstances(blobMesh, blobN);
}
