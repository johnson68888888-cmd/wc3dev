// Per-frame instanced overlays: projectile arrows, unit health bars (camera-facing) and soft blob shadows.
import { instancedGeo, merge, xf } from '@wc3dev/procgeo';
import { setInstance, showInstances, uploadFirst } from '@wc3dev/render';
import { attribute, length, mix, positionGeometry, smoothstep, step, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { OVERLAYS } from './data/view.ts';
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
showInstances(arrowMesh, 0);
scene.add(arrowMesh);

/** Draws every projectile as an arrow along its last step, extrapolated by `a` (loop alpha) so it lands on time. */
export function projView(a: number): void {
  for (let i = 0; i < P.n; i++) {
    const x = P.x[i];
    const y = P.y[i];
    const z = P.z[i];
    const dx = x - P.ox[i];
    const dy = y - P.oy[i];
    const dz = z - P.oz[i];
    _dummy.position.set(x + dx * a, y + dy * a, z + dz * a);
    _dummy.lookAt(x + dx * (a + 1), y + dy * (a + 1), z + dz * (a + 1));
    _dummy.scale.setScalar(P.scale[i]);
    _dummy.updateMatrix();
    arrowMesh.setMatrixAt(i, _dummy.matrix);
  }
  showInstances(arrowMesh, P.n);
}

const { bar: BAR, blob: BLOB } = OVERLAYS;
const HPB_MAX = BAR.max;
const BAR_H = BAR.h;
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
  const b = BAR.border;
  const edge = step(px.x, b)
    .add(step(at.w.sub(b), px.x))
    .add(step(px.y, b))
    .add(step(BAR_H - b, px.y));
  const full = mix(vec3(...BAR.low), vec3(...BAR.high), smoothstep(BAR.lowAt, BAR.highAt, f));
  const col = mix(vec3(...BAR.empty), full, step(uv().x, f));
  m.colorNode = vec4(col.mul(step(edge, 0)), BAR.alpha);
  return m;
}
const hpGeo = instancedGeo(new THREE.PlaneGeometry(1, 1));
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
const BLOB_MAX = BLOB.max;
function blobMat(): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
  const d = length(uv().sub(0.5)).mul(2);
  m.colorNode = vec4(0, 0, 0, smoothstep(BLOB.core, 1, d).oneMinus().mul(BLOB.dark));
  return m;
}
const blobMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), blobMat(), BLOB_MAX);
blobMesh.frustumCulled = false;
showInstances(blobMesh, 0);
blobMesh.renderOrder = 1;
scene.add(blobMesh);
let blobN = 0;
export function blobBegin(): void {
  blobN = 0;
}
export function blobPush(x: number, z: number, r: number): void {
  if (blobN >= BLOB_MAX) return;
  setInstance(blobMesh, blobN++, x, BLOB.y, z, 0, r * 2, 1, r * 2);
}
export function blobEnd(): void {
  showInstances(blobMesh, blobN);
}
