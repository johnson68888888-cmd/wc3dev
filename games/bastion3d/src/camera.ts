// RTS camera: pan (keys, screen edges), rotate, zoom, shake, debug pose; lights follow; screen <-> ground helpers.
import { clamp, createShake, lerp, smooth } from '@wc3dev/core';
import { createInput } from '@wc3dev/input';
import { groundPicker } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { BINDINGS } from './data/bindings.ts';
import { SHAKE } from './data/view.ts';
import { REDUCED } from './env.ts';
import { camera, canvas, moon, stage } from './render.ts';

export const CAM = {
  tx: 0,
  tz: 6,
  dist: 46,
  tdist: 46,
  yaw: 0.55,
  tyaw: 0.55,
  orbit: true,
  /** Middle-button rotation in progress (no edge panning). */
  rotating: false,
  /** Debug close-up pose overriding the camera (`__view`, `__dbg.CAM.fix`). */
  fix: null as { pos: [number, number, number]; at: [number, number, number] } | null,
};
// handlers are attached in controls.ts; the camera reads held keys and the mouse position here
export const input = createInput(canvas, BINDINGS);
const _off = new THREE.Vector3();
const shake = createShake(SHAKE.decay, SHAKE.freq, SHAKE.scale);
export function camShake(a: number): void {
  if (!REDUCED) shake.add(a);
}
export function camFocus(x: number, z: number): void {
  CAM.tx = x;
  CAM.tz = z;
}

const PAN = { x: 0, z: 0 };
/** Pan direction from held keys and (mouse only, not while rotating or orbiting) the screen edges, into PAN. */
function panInput(): void {
  let fx = 0;
  let fz = 0;
  if (input.held('camUp')) fz -= 1;
  if (input.held('camDown')) fz += 1;
  if (input.held('camLeft')) fx -= 1;
  if (input.held('camRight')) fx += 1;
  const p = input.pointer;
  if (p.inside && !p.touch && !CAM.rotating && !CAM.orbit) {
    const m = 6;
    if (p.x <= m) fx -= 1;
    if (p.x >= innerWidth - m) fx += 1;
    if (p.y <= m) fz -= 1;
    if (p.y >= innerHeight - m) fz += 1;
  }
  PAN.x = fx;
  PAN.z = fz;
}

export function camUpdate(dt: number): void {
  if (CAM.orbit) CAM.tyaw += dt * 0.05;
  panInput();
  const fx = PAN.x;
  const fz = PAN.z;
  if (input.held('camRotLeft')) CAM.tyaw += dt * 1.6;
  if (input.held('camRotRight')) CAM.tyaw -= dt * 1.6;
  const sp = CAM.dist * 1.1 * dt;
  const sy = Math.sin(CAM.yaw);
  const cy = Math.cos(CAM.yaw);
  // screen-up on the ground is -(sin yaw, cos yaw); screen-right is (cos yaw, -sin yaw)
  CAM.tx = clamp(CAM.tx + (fx * cy + fz * sy) * sp, -96, 96);
  CAM.tz = clamp(CAM.tz + (-fx * sy + fz * cy) * sp, -96, 96);
  CAM.dist += (CAM.tdist - CAM.dist) * (1 - Math.exp(-dt * 10));
  CAM.yaw += (CAM.tyaw - CAM.yaw) * (1 - Math.exp(-dt * 10));
  const pitch = lerp(0.72, 1.08, smooth(14, 100, CAM.dist));
  camera.position.set(
    CAM.tx + Math.sin(CAM.yaw) * Math.cos(pitch) * CAM.dist,
    Math.sin(pitch) * CAM.dist,
    CAM.tz + Math.cos(CAM.yaw) * Math.cos(pitch) * CAM.dist,
  );
  camera.lookAt(CAM.tx, 0.5, CAM.tz);
  if (CAM.fix) {
    camera.position.set(...CAM.fix.pos);
    camera.lookAt(...CAM.fix.at);
  }
  shake.step(dt, performance.now() / 1000);
  camera.position.add(_off.set(...shake.off));
  lightsFollow();
}

/** The moon's shadow box follows the view and grows with zoom; the fill light keeps its offset. */
function lightsFollow(): void {
  const half = clamp(CAM.dist * 0.95, 22, 80);
  const sc = moon.shadow.camera;
  if (Math.abs(sc.right - half) > 2) {
    sc.left = -half;
    sc.right = half;
    sc.top = half;
    sc.bottom = -half;
    sc.updateProjectionMatrix();
  }
  stage.follow(CAM.tx, 0, CAM.tz);
}

const pickGround = groundPicker(camera);
/** Ground (y = 0) point under screen point (sx, sy), or null when the ray misses. */
export function groundAt(sx: number, sy: number, out = new THREE.Vector3()): THREE.Vector3 | null {
  return pickGround(sx, sy, out);
}
const _proj = new THREE.Vector3();
const _screen: [number, number, number] = [0, 0, 0];
/** Screen x, y (CSS px) and depth (> 1 behind the camera) of a world point; the array is reused. */
export function toScreen(x: number, y: number, z: number): [number, number, number] {
  _proj.set(x, y, z).project(camera);
  _screen[0] = ((_proj.x + 1) / 2) * innerWidth;
  _screen[1] = ((1 - _proj.y) / 2) * innerHeight;
  _screen[2] = _proj.z;
  return _screen;
}

/** The camera's view frustum, updated once per frame after the camera moved. */
export const viewFrustum = new THREE.Frustum();
const _pm = new THREE.Matrix4();
export function frustumUpdate(): void {
  viewFrustum.setFromProjectionMatrix(_pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
}
const _sph = new THREE.Sphere();
/** Whether a sphere is (partly) on screen this frame. */
export function inView(x: number, y: number, z: number, r: number): boolean {
  _sph.center.set(x, y, z);
  _sph.radius = r;
  return viewFrustum.intersectsSphere(_sph);
}
