// Shared, bounded particle and point light pools for visible horde sites.
import { markLate } from '@wc3dev/render';
import { uniform } from 'three/tsl';
import * as T from 'three/webgpu';
import { borrowFirelight } from '../fire/flames.ts';
import { airInk } from '../fx/air-ink.ts';
import { faceCamera } from '../fx/cards.ts';
import { camera, scene } from '../render/render.ts';
import { nightLook } from '../weather/night-view.ts';

const clock = uniform(0);

export const loop = (v) => v - Math.floor(v);

// Air layers share the game shader and a fixed draw budget. Only the short-lived
// pressure wakes are bespoke. All paths use a source-local clock and fixed seeds.
const pt = new T.Vector3();
const dir = new T.Vector3();
let pools;
function init() {
  const ink = airInk(clock);
  pools = {
    mist: ink('mist', 260, 4),
    smoke: ink('smoke', 24, 4),
    flame: ink('flame', 18, 5),
    hearth: ink('hearth', 20, 5),
    spark: ink('spark', 460, 7),
    halo: ink('halo', 130, 6),
    wisp: ink('wisp', 90, 5),
  };
  for (const p of Object.values(pools)) {
    markLate(p.mesh);
    scene.add(p.mesh);
  }
}
let anchor;
let lodLevel;
let slot;
let night;
let pose;
let first;
const lamp = new T.PointLight();
function at(x, y, z) {
  return pt.set(x, y, z).applyMatrix4(anchor);
}
function light(x, y, z, color, power, radius) {
  if (power < 0.001 || slot >= 6) return;
  lamp.position.copy(at(x, y, z));
  lamp.distance = radius;
  lamp.decay = 1.45;
  lamp.color.setRGB(...color);
  lamp.intensity = power * (1 + night * 0.54);
  borrowFirelight(lamp, slot++);
}
function tint(pool, col, k) {
  return pool.tint(col[0] * k, col[1] * k, col[2] * k);
}
function glow(x, y, z, c, size, k, long = 1, pool = pools.spark) {
  if (k < 0.002) return;
  at(x, y, z);
  tint(pool, c, k).face(pt.x, pt.y, pt.z, size, size * long, 0, 0);
}
function halo(x, y, z, c, size, k) {
  glow(x, y, z, c, size, k, 1, pools.halo);
}
function puff(x, y, z, c, size, i, u, h = 1) {
  if (size < 0.02 || u >= 1 || u <= 0) return;
  at(x, y, z);
  tint(pools.mist, c, 1).face(pt.x, pt.y, pt.z, size, size * h, i * 3.13, u);
}
function thread(x, y, z, dx, dy, dz, w, c, k, i) {
  if (k < 0.002) return;
  at(x, y, z);
  dir.set(dx, dy, dz);
  const len = dir.length();
  dir.transformDirection(anchor);
  tint(pools.wisp, c, 1).along(pt.x, pt.y, pt.z, w, len, dir, i, k);
}
function begin(seconds) {
  clock.value = seconds;
  slot = 3;
  first = true;
}
function end() {
  if (pools) for (const p of Object.values(pools)) p.end();
}

export function emit(root, state, run, t, a) {
  root.updateWorldMatrix(true, false);
  const d = camera.position.distanceTo(pt.setFromMatrixPosition(root.matrixWorld));
  if (d > 62) return;
  if (first) {
    night = nightLook();
    faceCamera();
    first = false;
  }
  anchor = root.matrixWorld;
  pose = state;
  lodLevel = d > 21;
  if (!pools) init();

  run(t, a);
}
export { at, begin, clock, end, glow, halo, light, lodLevel, pools, pose, pt, puff, thread };
