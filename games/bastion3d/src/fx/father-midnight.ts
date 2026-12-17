// Stop the shards over the target and split the field on the damage tick. The world outside keeps moving.
import { Vector3 } from 'three/webgpu';
import { REDUCED } from '../app/env.ts';
import { clockAt } from '../audio/sound-at.ts';
import { KNELL, TIME_BREAK as T } from '../data/father.ts';
import { camera } from '../render/render.ts';
import { timeClip, timeEye, timeLens, timeOrigin } from '../render/time-grade.ts';
import { groundY } from '../world/heights.ts';
import { inSight } from '../world/vision.ts';
import { RITE } from './ritual-batch.ts';
import { TONE } from './ritual-mats.ts';
import { CHAR, fork, rupture } from './ritual-motion.ts';
import { ribbonPoint } from './strike-batch.ts';

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const crimson = [3.86, 0.032, 0.08] as const;
const white = [3.15, 2.61, 1.97] as const;
const point = new Vector3();
const reach = KNELL.skill.radius;
const beats = [-1.23, -0.79, -0.46, -0.24];
let mark = 0;
function countdown(x: number, z: number, age: number): void {
  let n = 0;
  while (n < beats.length && age >= beats[n]) n++;
  if (n > mark && age < 0) clockAt(x, z);
  mark = n;
}
export function resetMidnight(): void {
  mark = 0;
  timeLens.value.set(0, 0, 0, 0);
}
function focus(x: number, y: number, z: number, age: number): void {
  if (!inSight(x, z)) return;
  point.set(x, y + 1.52, z).project(camera);
  if (point.z >= 0 && point.z <= 1 && Math.abs(point.x) <= 1 && Math.abs(point.y) <= 1) countdown(x, z, age);
  if (REDUCED) return;
  const drain = clamp((age + T.lock + 0.33) / 0.33) * clamp(1 - age / T.return);
  const snap = age < 0 ? 0 : clamp(1 - age / T.split) ** 2;
  timeLens.value.set(x, z, drain, snap);
  timeOrigin.value.set(0.5 + 0.5 * point.x, 0.5 - 0.5 * point.y, y);
  timeEye.value.set(camera.position.x, camera.position.y, camera.position.z, age + T.lock);
  timeClip.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
}
// Each chip follows a distinct orbit. At lock all trajectories become constant until the fracture.
function glass(x: number, y: number, z: number, turn: number, age: number, k: number): void {
  const released = clamp(age / 0.91);
  const launch = 1 - (1 - released) ** 3;
  for (let i = 0; i < 50; i++) {
    const f = (i * 0.713) % 1;
    const h = (i * 0.389) % 1;
    const a = i * 2.39996 + turn * (0.43 + 0.54 * f) + 0.38 * launch;
    const r = (0.44 + 0.53 * f) * reach * (0.76 + 0.24 * k + 0.9 * launch);
    const px = x + Math.sin(a) * r;
    const pz = z + Math.cos(a) * r;
    const rise = 0.28 + 5.87 * h;
    const py = y + rise * k * (1 - released * released) + 10 * released * (1 - released);
    const spin = turn * 0.72 + launch * 5.26;
    const w = (0.024 + 0.089 * f) * k * (1 - released);
    RITE.rock.stand(
      px,
      py,
      pz,
      w,
      (0.12 + 0.58 * h) * k * (1 - released),
      k,
      i % 4 ? TONE.gilt : TONE.ichor,
      a,
      spin + f * 4.1,
      spin + f * 7,
    );
    if (i % 5 === 0) RITE.star.face(px, py, pz, w * 3, 0.78 * k, TONE.sun);
  }
}
// Torn strips of the escapement rise along the dome, hang motionless and burst out on the toll.
function escapement(x: number, y: number, z: number, yaw: number, turn: number, age: number, k: number): void {
  const flight = clamp(age / 0.54);
  const burst = 1 - (1 - flight) ** 3;
  const fade = k * (1 - flight) ** 2;
  const glint = clamp(1 - Math.abs(age + T.lock) * 7);
  const spin = yaw + turn * 1.87 - burst * 0.53;
  for (let j = 0; j < 12; j++) {
    const phase = j * 2.39996;
    const a = spin + (j * Math.PI) / 6;
    const len = 0.36 + 0.28 * Math.sin(phase) ** 2;
    const lift = (0.61 + 0.53 * Math.cos(phase)) * (0.3 + k * 0.7);
    for (let i = 0; i <= 12; i++) {
      const u = i / 12;
      const t = a - u * len;
      const arc = lift * (1 - 0.88 * u);
      const r = reach * (Math.cos(arc) + 0.83 * burst) * (0.79 + 0.21 * k);
      const px = x + Math.sin(t) * r;
      const pz = z + Math.cos(t) * r;
      const py = y + 0.1 + reach * Math.sin(arc) + burst * (lift + 0.42);
      const w = (0.017 + 0.032 * (j % 3) + glint * 0.03) * (1 - u) ** 0.7;
      ribbonPoint(i === 0, px, py, pz, Math.sin(t) * w, w * 0.8, Math.cos(t) * w, j % 4 ? CHAR.gold : white, fade);
      if (i === 0) RITE.star.face(px, py, pz, 0.25 + 0.37 * glint, fade, TONE.sun);
    }
  }
}
function ticks(x: number, z: number, yaw: number, turn: number, age: number, k: number): void {
  const split = clamp(age * 4);
  const fade = k * (1 - split);
  for (let j = 0; j < 60; j++) {
    const a = yaw + (j * Math.PI) / 30 + turn * 1.87;
    const r = reach * (0.985 + 0.36 * split);
    const s = Math.sin(a);
    const c = Math.cos(a);
    const px = x + s * r;
    const pz = z + c * r;
    const y = groundY(px, pz) + 0.136 + split;
    const big = j % 5 === 0;
    const h = (big ? 0.43 : 0.144) * fade;
    const w = (big ? 0.066 : 0.033) * fade;
    ribbonPoint(true, px, y, pz, c * w, 0, -s * w, white, fade);
    ribbonPoint(false, px - s * h, y + h * 0.27, pz - c * h, c * w * 0.52, 0, -s * w * 0.52, CHAR.gold, fade);
  }
}
function incisions(x: number, y: number, z: number, age: number): void {
  for (let j = 0; j < 9; j++) {
    const q = clamp((age + 0.31 - j * 0.033) * 18);
    const fade = clamp((0.5 - age - 0.01 * j) / 0.44);
    if (!q || !fade) continue;
    const s = Math.sin(j * 2.41);
    const c = Math.cos(j * 2.41);
    const tilt = Math.sin(j * 4.4) * 0.82;
    const d = reach * (0.67 + (j % 4) * 0.11) * (1 + Math.max(0, age) * 3.6);
    const core = age >= 0 ? clamp(1 - age * 3.4) : 0;
    const width = (0.031 + core * 0.117) * fade;
    const h = y + 0.71 + 0.52 * (j % 5);
    for (let i = 0; i <= 6; i++) {
      const t = (q * i) / 6;
      const v = d * (2 * t - 1);
      const w = width * (1 - (2 * t - 1) ** 2);
      ribbonPoint(i === 0, x + c * v, h + tilt * v, z + s * v, s * w, w, -c * w, j % 3 ? crimson : white, fade);
    }
  }
}
function toll(x: number, y: number, z: number, age: number): void {
  const heat = clamp(1 - age / 0.41);
  const crown = clamp(1 - age / 0.79);
  RITE.column.link(x, y, z, x, y + 12, z, 2.42 * heat, heat, TONE.sun);
  RITE.column.link(x, y, z, x, y + 14, z, 5.38 * heat, heat * 0.58, TONE.ichor);
  RITE.star.face(x, y + 1.1, z, 4.83 * heat, heat, TONE.sun);
  RITE.faults.stand(x, y + 0.09, z, reach, 1, crown, TONE.ichor);
  if (crown > 0) rupture(x, z, reach, age / 0.8, TONE.ichor);
  if (heat > 0)
    for (let j = 0; j < 6; j++) {
      const a = j * 2.41;
      fork(
        x,
        y + 5.98,
        z,
        x + Math.sin(a) * reach,
        y,
        z + Math.cos(a) * reach,
        j,
        0.057,
        j % 2 ? crimson : CHAR.gold,
        heat,
      );
    }
}

export function midnight(x: number, z: number, yaw: number, age: number): void {
  if (age < -T.gather || age > 0.93) return;
  const y = groundY(x, z);
  focus(x, y, z, age);
  const turn = clamp((-age - T.lock) / (T.gather - T.lock)) ** 1.61;
  const k = clamp((age + T.gather) * 1.33);
  const fracture = clamp(Math.max(0, age) / 0.28);
  const dial = k * (1 - fracture) ** 2;
  if (dial > 0.002) {
    const size = 2.96 * (0.34 + 0.66 * k) * (1 + fracture * 0.68);
    // When orbiting close to the caster, the separate target dial can pass directly through the lens.
    const top = y + 2.54 + 2.68 * k;
    const depth = -point.set(x, top, z).applyMatrix4(camera.matrixWorldInverse).z;
    const clear = clamp((depth / size - 0.78) * 0.86);
    RITE.veil.face(x, top, z, size, 0.84 * dial * clear, 0.001 + turn * 10.7);
  }
  glass(x, y, z, turn * 3.65, age, k);
  if (age < 0.54) escapement(x, y, z, yaw, turn, age, k);
  if (age < 0.25) ticks(x, z, yaw, turn, age, k);
  if (age >= -0.31) incisions(x, y, z, age);
  if (age >= 0) toll(x, y, z, age);
}
