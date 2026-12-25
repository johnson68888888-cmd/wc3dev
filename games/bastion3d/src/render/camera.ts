// RTS camera: pan (keys, screen edges), rotate, zoom, shake, debug pose; lights follow; screen <-> ground helpers.
import { clamp, createShake, lerp, smooth } from '@wc3dev/core';
import { createInput } from '@wc3dev/input';
import { groundPicker } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { REDUCED } from '../app/env.ts';
import { PREFS } from '../app/prefs.ts';
import { CAMERA, SHADOW_BOX, SHAKE } from '../data/view.ts';
import { drawnCursor, NATIVE_GRAB, setGrab } from '../input/cursor-grab.ts';
import { gameBindings } from '../input/keymap.ts';
import { CAMP } from '../world/grid.ts';
import { groundY, RELIEF_SPAN } from '../world/heights.ts';
import { followEnd, followStep, panBy } from './camera-follow.ts';
import { inViewUpdate } from './in-view.ts';
import { camera, canvas, moon, stage } from './render.ts';
import { spectating, watchFrame } from './spectator.ts';
import { bossClip, solarShake } from './time-grade.ts';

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
// Per-frame DOM hit-test cache: avoids 5+ querySelector and 3+ elementFromPoint calls (and post-write reflows) per
// frame.
let domCacheOn = false;
let cachedOverlay: boolean | null = null;
let cachedWorld: boolean | null = null;
let cachedPx = Number.NaN;
let cachedPy = Number.NaN;
/** Call once at the start of renderFrame (before DOM writes) to memoize overlay / world hit queries for the frame. */
export function frameDomBegin(): void {
  domCacheOn = true;
  cachedOverlay = null;
  cachedWorld = null;
}
/** Ends per-frame DOM memoization so event handlers between frames always read live state. */
export function frameDomEnd(): void {
  domCacheOn = false;
}
/** A menu, dialog or popover is up (no edge panning, no world hover). */
export function overlayOpen(): boolean {
  if (!domCacheOn) return document.querySelector('dialog[open], [popover]:popover-open') !== null;
  if (cachedOverlay === null) cachedOverlay = document.querySelector('dialog[open], [popover]:popover-open') !== null;
  return cachedOverlay;
}
/** True only when the pointer rests directly over the 3D battlefield canvas (never through menus, popovers or HUD). */
export function pointerOnWorld(): boolean {
  if (overlayOpen()) return false;
  const { x, y } = input.pointer;
  if (!domCacheOn) return document.elementFromPoint(x, y) === canvas;
  if (cachedWorld === null || x !== cachedPx || y !== cachedPy) {
    cachedPx = x;
    cachedPy = y;
    cachedWorld = document.elementFromPoint(x, y) === canvas;
  }
  return cachedWorld;
}
/** 鼠标锁定 is on. The desktop shell lets the cursor go while a menu is up (the real cursor stays where it is); a
 *  browser keeps its pointer lock there (the drawn cursor works menus, sliders included), because an unlock shows the
 *  real cursor back where the lock began, a jump to mid-window. */
const lockAllowed = (): boolean => PREFS.lockMouse && !(NATIVE_GRAB && overlayOpen());
// handlers are attached in controls.ts; the camera reads held keys and the mouse position here. A press on the
// battlefield (setting 鼠标锁定) keeps the mouse in the window, so edge panning works where it would leave: a browser
// locks the pointer and draws the cursor, the desktop shell confines the real cursor (cursor-grab.ts), whose image a
// desktop fullscreen hides behind the drawn cursor following it.
export const input = createInput(canvas, gameBindings(), {
  lock: {
    cursor: document.getElementById('vcursor') as HTMLElement,
    auto: lockAllowed,
    sensitivity: () => PREFS.mouseSens,
    confine: NATIVE_GRAB ? setGrab : undefined,
    follow: drawnCursor,
  },
});
const hideOsCursor = (): void => {
  document.documentElement.classList.toggle('drawn-cursor', drawnCursor());
};
addEventListener('resize', hideOsCursor);
hideOsCursor();
/** Lets the mouse go when the setting is off, or while a menu is up in the desktop shell (call per frame; cheap). */
export function lockUpdate(): void {
  if (!lockAllowed()) input.unlock();
}
const _off = new THREE.Vector3();
const shake = createShake(SHAKE.decay, SHAKE.freq, SHAKE.scale);
export function camShake(a: number): void {
  if (!REDUCED && PREFS.shake) shake.add(a);
}
/** Jumps the look-at point; ends follow mode. */
export function camFocus(x: number, z: number): void {
  spectating.value = false;
  followEnd();
  CAM.tx = x;
  CAM.tz = z;
}
/** Moves the look-at point by (dx, dz) m, kept within the map. */
function camPan(dx: number, dz: number): void {
  panBy(CAM, dx, dz);
}
/** Sets the zoom target, kept within the zoom range. */
export function camZoomTo(dist: number): void {
  CAM.tdist = clamp(dist, CAMERA.minDist, PREFS.camMax);
}
/** Wheel zoom by `delta` (wheel units, 100 = one notch), scaled by the 镜头速度 pref. */
export function camWheel(delta: number): void {
  spectating.value = false;
  camZoomTo(CAM.tdist * CAMERA.wheel ** ((delta / 100) * PREFS.camSpeed));
}
/** The pose a new game starts from (centred on the map's camp spawn). */
export function camStart(): void {
  camFocus(CAMP.x + CAMERA.startX, CAMP.z + CAMERA.startZ);
  camZoomTo(PREFS.camDefault);
  CAM.tyaw = CAMERA.startYaw;
}

const PAN = { x: 0, z: 0 };

/** Edge pan contribution into PAN across the entire screen rim (even over #top / #console, skipped on open dialogs). */
function edgePan(): void {
  const p = input.pointer;
  if (!p.inside || CAM.rotating || CAM.orbit || overlayOpen()) return;
  const m = CAMERA.edge;
  PAN.x += (p.x >= innerWidth - m ? 1 : 0) - (p.x <= m ? 1 : 0);
  PAN.z += (p.y >= innerHeight - m ? 1 : 0) - (p.y <= m ? 1 : 0);
}

/** Pan direction from held keys and (mouse only, not while rotating, orbiting or over an open dialog) screen edges. */
function panInput(): void {
  PAN.x = (input.held('camRight') ? 1 : 0) - (input.held('camLeft') ? 1 : 0);
  PAN.z = (input.held('camDown') ? 1 : 0) - (input.held('camUp') ? 1 : 0);
  edgePan();
}

/** `target`: where the selection stands, read only while follow mode is on. */
export function camUpdate(dt: number, target: { x: number; z: number } | null): void {
  if (CAM.orbit) CAM.tyaw += dt * CAMERA.orbit;
  panInput();
  watchFrame(CAM, dt, !!(PAN.x || PAN.z || CAM.rotating || input.held('camRotLeft') || input.held('camRotRight')));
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
  if (shake.active) camera.position.add(_off.set(shake.off[0], shake.off[1], shake.off[2]));
  camera.position.add(solarShake);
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
const _dir = new THREE.Vector3();
const _ray = { x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 0 };
/** The view ray through screen point (sx, sy), `d` one metre long; the object is reused. */
export function rayAt(sx: number, sy: number): typeof _ray {
  const { x, y, z } = camera.getWorldPosition(_dir);
  Object.assign(_ray, { x, y, z });
  _dir.set((sx / innerWidth) * 2 - 1, 1 - (sy / innerHeight) * 2, 0.5).unproject(camera);
  _dir.set(_dir.x - x, _dir.y - y, _dir.z - z).normalize();
  return Object.assign(_ray, { dx: _dir.x, dy: _dir.y, dz: _dir.z });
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
/** The view as `InstanceCells.update` takes it. */
export const IN_VIEW: readonly THREE.Frustum[] = [viewFrustum];
const _pm = new THREE.Matrix4();
export function frustumUpdate(): void {
  viewFrustum.setFromProjectionMatrix(_pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  bossClip.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
  inViewUpdate(viewFrustum);
}
