// RTS camera: pan (keys, screen edges), rotate, zoom, shake, debug pose; lights follow; screen <-> ground helpers.
import { clamp, createShake, lerp, smooth } from '@wc3dev/core';
import { createInput } from '@wc3dev/input';
import { groundPicker } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { followEnd, followStep } from './camera-follow.ts';
import { CAMERA, SHADOW_BOX, SHAKE } from './data/view.ts';
import { REDUCED } from './env.ts';
import { HALF } from './grid.ts';
import { groundY, RELIEF_SPAN } from './heights.ts';
import { BINDINGS } from './keymap.ts';
import { PREFS } from './prefs.ts';
import { camera, canvas, moon, stage } from './render.ts';

export const CAM = {
  tx: 0,
  tz: CAMERA.menuZ as number,
  dist: CAMERA.menuDist as number,
  tdist: CAMERA.menuDist as number,
  yaw: CAMERA.startYaw as number,
  tyaw: CAMERA.startYaw as number,
  orbit: true,
  /** Middle-button rotation in progress (no edge panning). */
  rotating: false,
  /** Debug close-up pose overriding the camera (`__view`, `__dbg.CAM.fix`). */
  fix: null as { pos: [number, number, number]; at: [number, number, number] } | null,
};
/** A menu, dialog or popover is up: its sliders and fields need the real mouse, so no pointer lock. */
const overlayOpen = (): boolean => document.querySelector('dialog[open], [popover]:popover-open') !== null;
// handlers are attached in controls.ts; the camera reads held keys and the mouse position here. The pointer locks
// on a press on the battlefield (setting 鼠标锁定), so edge panning works when the mouse would leave the window.
export const input = createInput(canvas, BINDINGS, {
  lock: {
    cursor: document.getElementById('vcursor') as HTMLElement,
    auto: () => PREFS.lockMouse && !overlayOpen(),
  },
});
/** Lets the mouse go while an overlay is up (call per frame; cheap unless locked). */
export function lockUpdate(): void {
  if (input.locked && overlayOpen()) input.unlock();
}
const _off = new THREE.Vector3();
const shake = createShake(SHAKE.decay, SHAKE.freq, SHAKE.scale);
export function camShake(a: number): void {
  if (!REDUCED && PREFS.shake) shake.add(a);
}
/** Jumps the look-at point; ends follow mode. */
export function camFocus(x: number, z: number): void {
  followEnd();
  CAM.tx = x;
  CAM.tz = z;
}
/** Moves the look-at point by (dx, dz) m, kept within the map. */
export function camPan(dx: number, dz: number): void {
  CAM.tx = clamp(CAM.tx + dx, -HALF, HALF);
  CAM.tz = clamp(CAM.tz + dz, -HALF, HALF);
}
/** Sets the zoom target, kept within the zoom range. */
export function camZoomTo(dist: number): void {
  CAM.tdist = clamp(dist, CAMERA.minDist, CAMERA.maxDist);
}
/** Wheel zoom by `delta` (wheel units, 100 = one notch), scaled by the 镜头速度 pref. */
export function camWheel(delta: number): void {
  camZoomTo(CAM.tdist * CAMERA.wheel ** ((delta / 100) * PREFS.camSpeed));
}
/** The pose a new game starts from. */
export function camStart(): void {
  camFocus(CAMERA.startX, CAMERA.startZ);
  CAM.tdist = CAMERA.startDist;
  CAM.tyaw = CAMERA.startYaw;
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
    const m = CAMERA.edge;
    if (p.x <= m) fx -= 1;
    if (p.x >= innerWidth - m) fx += 1;
    if (p.y <= m) fz -= 1;
    if (p.y >= innerHeight - m) fz += 1;
  }
  PAN.x = fx;
  PAN.z = fz;
}

/** `target`: where the selection stands, read only while follow mode is on. */
export function camUpdate(dt: number, target: { x: number; z: number } | null): void {
  if (CAM.orbit) CAM.tyaw += dt * CAMERA.orbit;
  panInput();
  const fx = PAN.x;
  const fz = PAN.z;
  if (input.held('camRotLeft')) CAM.tyaw += dt * CAMERA.rotKeys;
  if (input.held('camRotRight')) CAM.tyaw -= dt * CAMERA.rotKeys;
  const sp = CAM.dist * CAMERA.pan * PREFS.camSpeed * dt;
  const sy = Math.sin(CAM.yaw);
  const cy = Math.cos(CAM.yaw);
  // screen-up on the ground is -(sin yaw, cos yaw); screen-right is (cos yaw, -sin yaw)
  camPan((fx * cy + fz * sy) * sp, (-fx * sy + fz * cy) * sp);
  followStep(CAM, target, dt, fx !== 0 || fz !== 0);
  const ease = 1 - Math.exp(-dt * CAMERA.ease);
  CAM.dist += (CAM.tdist - CAM.dist) * ease;
  CAM.yaw += (CAM.tyaw - CAM.yaw) * ease;
  const pitch = lerp(CAMERA.pitchNear, CAMERA.pitchFar, smooth(CAMERA.zoomNear, CAMERA.zoomFar, CAM.dist));
  camera.position.set(
    CAM.tx + Math.sin(CAM.yaw) * Math.cos(pitch) * CAM.dist,
    Math.sin(pitch) * CAM.dist,
    CAM.tz + Math.cos(CAM.yaw) * Math.cos(pitch) * CAM.dist,
  );
  camera.lookAt(CAM.tx, CAMERA.lookY, CAM.tz);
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
  const half = clamp(CAM.dist * SHADOW_BOX.perDist, SHADOW_BOX.min, SHADOW_BOX.max);
  const sc = moon.shadow.camera;
  if (Math.abs(sc.right - half) > SHADOW_BOX.step) {
    sc.left = -half;
    sc.right = half;
    sc.top = half;
    sc.bottom = -half;
    sc.updateProjectionMatrix();
  }
  stage.follow(CAM.tx, 0, CAM.tz);
}

const pickGround = groundPicker(camera, 0, { at: groundY, span: RELIEF_SPAN });
/** Ground point under screen point (sx, sy), or null when the ray misses. */
export function groundAt(sx: number, sy: number, out = new THREE.Vector3()): THREE.Vector3 | null {
  return pickGround(sx, sy, out);
}
const _proj = new THREE.Vector3();
const _screen: [number, number, number] = [0, 0, 0];
/** Screen x, y (CSS px) and depth (> 1 behind the camera) of the point `dy` above the ground at (x, z); the array is
 *  reused. */
export function toScreen(x: number, dy: number, z: number): [number, number, number] {
  _proj.set(x, groundY(x, z) + dy, z).project(camera);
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
/** Whether a sphere of radius r, 1 m above the ground at (x, z), is (partly) on screen this frame. */
export function inView(x: number, z: number, r: number): boolean {
  _sph.center.set(x, groundY(x, z) + 1, z);
  _sph.radius = r;
  return viewFrustum.intersectsSphere(_sph);
}
