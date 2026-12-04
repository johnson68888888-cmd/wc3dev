// Orbit camera that follows the boss, glides to a three-quarter view when left alone, and shakes on impacts.
import { noise3 } from '@wc3dev/core';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import * as THREE from 'three/webgpu';
import { CAM, PATH_R } from './data/demo.ts';
import { REDUCED } from './env.ts';
import { camera, canvas } from './stage.ts';

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = CAM.minDist;
controls.maxDistance = CAM.maxDist;
controls.maxPolarAngle = Math.PI * 0.49;
const focus = new THREE.Vector3(PATH_R, CAM.focusY, 0);
const lastFocus = focus.clone();
controls.target.copy(focus);
camera.position.set(PATH_R + 7.5, 3.4, 9.5);

const S = { amp: 0, off: new THREE.Vector3(), lastInteract: -99, time: 0 };
controls.addEventListener('start', () => {
  S.lastInteract = Number.POSITIVE_INFINITY;
});
controls.addEventListener('end', () => {
  S.lastInteract = S.time;
});

/** Raises the shake amplitude (ignored with reduced motion). */
export function shake(a: number): void {
  if (!REDUCED) S.amp = Math.max(S.amp, a);
}

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const sph = new THREE.Spherical();

/** Per frame after the boss moved: follow `at` (boss root), glide around heading `yaw`, apply shake. */
export function stepCam(dt: number, t: number, at: THREE.Vector3, yaw: number): void {
  S.time = t;
  camera.position.sub(S.off);
  focus.lerp(_a.copy(at).setY(CAM.focusY), 1 - Math.exp(-dt * 4));
  const df = _b.copy(focus).sub(lastFocus);
  camera.position.add(df);
  controls.target.add(df);
  lastFocus.copy(focus);
  if (t - S.lastInteract > CAM.idle) glide(dt, yaw);
  controls.update();
  S.amp *= Math.exp(-dt * 4.5);
  S.off.set(noise3(t * 23, 0, 0), noise3(0, t * 23, 5), noise3(9, 0, t * 23)).multiplyScalar(S.amp * 0.5);
  camera.position.add(S.off);
}
function glide(dt: number, yaw: number): void {
  sph.setFromVector3(_b.copy(camera.position).sub(controls.target));
  let d = yaw + CAM.glideYaw - sph.theta;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  const k = 1 - Math.exp(-dt * 0.6);
  sph.theta += d * k;
  sph.phi += (CAM.glidePhi - sph.phi) * k;
  sph.radius += (CAM.glideDist - sph.radius) * k * 0.5;
  camera.position.copy(controls.target).add(_b.setFromSpherical(sph));
}
