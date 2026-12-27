// One visual track per live projectile or recent contact. Simulation time stops every layer on pause.
import { markLate, PartBatch, warmLate } from '@wc3dev/render';
import * as T from 'three/webgpu';
import { NO_DRAW, TEST } from '../app/env.ts';
import { BLD } from '../buildings/buildings.ts';
import { inspectable } from '../buildings/scout.ts';
import { FLIGHT } from '../data/game.ts';
import { borrowFirelight } from '../fire/flames.ts';
import { inView } from '../render/in-view.ts';
import { detail, scene } from '../render/render.ts';
import { G } from '../sim/game-state.ts';
import { P, PERCH_SOURCE } from '../units/proj-store.ts';
import { groundY } from '../world/heights.ts';
import { inSight } from '../world/vision.ts';
import { air, beginShots, endShots, prepareAir, V } from './fort-air.mjs';
import { bindShot } from './fort-bind.mjs';
import { finishScars, prepareScars, scar } from './fort-marks.mjs';
import { coreY, ramp, tilt } from './fort-motion.mjs';
import { mounts, templates } from './fort-parts.mjs';
import { acidShot } from './fort-plague.mjs';
import { bindRays, finishRays, prepareRays } from './fort-rays.mjs';
import { siegeShot } from './fort-siege.mjs';

const expiry = [2.55, 2.15, 1.46];
const shots = [acidShot, bindShot, siegeShot];
const hue = [
  [0.46, 1.12, 0.021],
  [0.023, 0.63, 1.27],
  [1.7, 0.48, 0.072],
];
const tracks = [[], [], []];
const MAX_TRACKS = 64;
const xAxis = V(1, 0, 0);
const yAxis = V(0, 1, 0);
const pivot = V();
const light = new T.PointLight(0xffffff, 0, 3.5, 1.65);
const power = [0, 0, 0];
let active = false;
let payloads;
// Sliced compilation begins as soon as a tower model is shown. An early shot has priority.
let ready;
function warm() {
  if (air || TEST || NO_DRAW) return;
  const batch = new T.Group();
  prepareAir(batch);
  prepareScars(batch, MAX_TRACKS);
  prepareRays(MAX_TRACKS, batch);
  scene.add(batch);
  ready = warmLate(batch);
}
function create(k) {
  return { k, hue: hue[k], light, from: V(), hit: V(), center: V(), fly: 0 };
}
function track(k, id) {
  const pool = tracks[k];
  let free;
  for (const l of pool) {
    if (l.id === id && l.contact === undefined) return l;
    if (l.id === undefined) free = l;
  }
  if (!free) {
    if (pool.length >= MAX_TRACKS) return;
    free = create(k);
    pool.push(free);
  }
  free.id = id;
  free.contact = undefined;
  free.source = BLD[id];
  free.fly = 0.2;
  free.yaw = free.source?.aimYaw ?? 0;
  return free;
}
function origin(l) {
  const b = l.source;
  l.connected = !!b?.alive && inspectable(b);
  const from = l.from;
  if (!b) {
    from.copy(l.hit);
    return;
  }
  if (l.k === 0) {
    const a = mounts.D03.sockets;
    pivot.set(...a.pivot);
    from
      .set(...a.nozzle)
      .sub(pivot)
      .applyAxisAngle(xAxis, tilt(0))
      .applyAxisAngle(yAxis, l.yaw)
      .add(pivot);
  } else if (l.k === 1) {
    const a = mounts.D04;
    from.set(...a.sockets.core);
    from.y += coreY(G.time) * a.actual[2] * 0.21;
  } else {
    const a = mounts.D05.sockets;
    pivot.set(...a.axle);
    from
      .set(...a.payload)
      .sub(pivot)
      .applyAxisAngle(xAxis, -0.151 + 1.68 * ramp(1.53, 1.97, 1.833))
      .add(pivot)
      .applyAxisAngle(yAxis, l.yaw);
  }
  from.x += b.x;
  from.z += b.z;
  from.y += groundY(b.x, b.z);
}
function payload(l) {
  if (l.stone) return;
  const template = templates.get('D05')?.getObjectByName('payload');
  if (!template) return;
  if (!payloads) {
    payloads = new PartBatch(template);
    markLate(payloads.group);
    scene.add(payloads.group);
  }
  l.stone = template.clone();
}
function draw(l, age) {
  if (!active) {
    if (ready?.(true)) ready = undefined;
    beginShots();
    active = true;
    power.fill(0);
  }
  l.used = true;
  l.low = detail.lod < 0.75;
  origin(l);
  if (l.k === 2 && age < 0) payload(l);
  if (age >= 0) scar(l, age, MAX_TRACKS);
  if (l.k === 1) bindRays(l, age, MAX_TRACKS);
  light.intensity = 0;
  shots[l.k](l, age);
  if (l.stone && age < 0) payloads.put(l.stone, 1);
  if (light.intensity > power[l.k]) {
    power[l.k] = light.intensity;
    light.color.setRGB(...l.hue);
    borrowFirelight(light, l.k);
  }
}
function flight(i, t) {
  if (!inView(P.x[i], P.z[i], 4) || !inSight(P.x[i], P.z[i])) return true;
  const k = PERCH_SOURCE.D03 - P.own[i];
  const l = track(k, P.oid[i]);
  if (!l) return false;
  const x = P.tx[i];
  const z = P.tz[i];
  l.center.set(x, groundY(x, z), z);
  l.hit.copy(l.center);
  l.hit.y += FLIGHT.hitY;
  l.fly = Math.max(0.05, Math.hypot(x - P.sx[i], z - P.sz[i]) / P.spd[i]);
  draw(l, Math.min(-0.00001, (t - 1) * l.fly));
  return true;
}
function contact(x, y, z, owner, id) {
  if (!inView(x, z, 5) || !inSight(x, z)) return;
  const l = track(PERCH_SOURCE.D03 - owner, id);
  if (!l) return;
  l.contact = G.time;
  l.center.set(x, groundY(x, z), z);
  l.hit.set(x, l.center.y + y, z);
}
function retire(l) {
  l.id = undefined;
  l.source = undefined;
  l.used = false;
}
function afterglow(l) {
  const age = G.time - l.contact;
  const { x, z } = l.center;
  if (age >= 0 && age < expiry[l.k] && inView(x, z, 5) && inSight(x, z)) draw(l, age);
}
function finish() {
  endShots();
  finishRays();
  payloads?.end();
  finishScars();
}
function end() {
  if (ready?.()) ready = undefined;
  for (const pool of tracks)
    for (const l of pool) {
      if (l.id === undefined) continue;
      if (l.contact !== undefined) afterglow(l);
      if (!l.used) retire(l);
      l.used = false;
    }
  if (active || dirty) finish();
  dirty = active;
  active = false;
}
let dirty = false;
function reset() {
  for (const pool of tracks) for (const l of pool) retire(l);
  if (active || dirty) {
    beginShots();
    finish();
  }
  active = dirty = false;
}
export default { warm, flight, contact, end, reset };
