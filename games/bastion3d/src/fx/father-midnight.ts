// Reverse the dial, arrest the falling shards, strike one still frame, then release the stored motion.
import { Vector3 } from 'three/webgpu';
import { REDUCED } from '../app/env.ts';
import { clockAt } from '../audio/sound-at.ts';
import { CANTICLE, LAMENTS, TIME_BREAK as T } from '../data/father.ts';
import { camera } from '../render/render.ts';
import { timeLens } from '../render/time-grade.ts';
import { G } from '../sim/game-state.ts';
import { groundY } from '../world/heights.ts';
import { inSight } from '../world/vision.ts';
import { freezeFrame } from './hitstop.ts';
import { RITE } from './ritual-batch.ts';
import { TONE } from './ritual-mats.ts';
import { CHAR, fork, rupture } from './ritual-motion.ts';
import { ribbonPoint } from './strike-batch.ts';

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const crimson = [3.86, 0.032, 0.08] as const;
const white = [3.15, 2.61, 1.97] as const;
const point = new Vector3();
const reach = LAMENTS[CANTICLE.knell].radius;
const beats = [-1.23, -0.79, -0.46, -0.24];
let mark = 0;
function countdown(x: number, z: number, age: number): void {
  let n = 0;
  while (n < beats.length && age >= beats[n]) n++;
  if (n > mark && age < 0) clockAt(x, z);
  mark = n;
}
let stoppedAt = -5;
let brokenAt = -5;
export function resetMidnight(): void {
  mark = 0;
  stoppedAt = brokenAt = -5;
  timeLens.value.set(0.5, 0.5, 0, 0);
}
function focus(x: number, y: number, z: number, age: number): void {
  point.set(x, y, z).project(camera);
  if (point.z > 1 || point.z < 0 || Math.abs(point.x) > 1 || Math.abs(point.y) > 1 || !inSight(x, z)) return;
  countdown(x, z, age);
  if (REDUCED) return;
  const drain = clamp((age + 0.97) / 0.66) * clamp((T.return - age) / T.return);
  const snap = age < 0 ? 0 : clamp(1 - age / T.split) ** 2;
  timeLens.value.set(0.5 + point.x * 0.5, 0.5 - point.y * 0.5, drain, snap);
  if (age < 0 && age >= -T.before && G.time - stoppedAt > 1) {
    stoppedAt = G.time;
    freezeFrame(T.hold);
  } else if (age >= 0 && age < 0.06 && G.time - brokenAt > 1) {
    brokenAt = G.time;
    freezeFrame(T.impact);
  }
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
function spires(x: number, z: number, yaw: number, age: number, k: number): void {
  const crash = clamp((age + 0.093) * 10.8) ** 2;
  const collapse = clamp(age * 1.48);
  const fade = 1 - collapse ** 2;
  for (let j = 0; j < 12; j++) {
    const angle = yaw + (j * Math.PI) / 6;
    const step = clamp((age + 1.39 - j * 0.037) * 2.3);
    const scale = step * fade;
    const rad = reach * (0.96 - 0.33 * crash);
    const px = x + Math.sin(angle) * rad;
    const pz = z + Math.cos(angle) * rad;
    const g = groundY(px, pz);
    const h = (j % 3 === 0 ? 3.66 : 1.75 + 0.51 * Math.sin(j * 1.9)) * scale;
    RITE.fang.stand(px, g - 0.115, pz, 0.37 * scale, h, k, TONE.ichor, angle, 0.19 - 0.83 * crash, 0.1);
    RITE.fang.stand(px, g, pz, 0.17 * scale, h * 0.86, scale, TONE.gilt, angle, 0.31 - 0.91 * crash, -0.18);
    RITE.star.face(px, g + 0.19, pz, 0.43 * scale, k, TONE.ichor);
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
    const d = (4.4 + (j % 4) * 0.92) * (1 + Math.max(0, age) * 2.52);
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
  RITE.faults.stand(x, y + 0.09, z, 6.72, 1, crown, TONE.ichor);
  if (crown > 0) rupture(x, z, reach * 1.24, age / 0.8, TONE.ichor);
  if (heat > 0)
    for (let j = 0; j < 6; j++) {
      const a = j * 2.41;
      fork(
        x,
        y + 5.98,
        z,
        x + Math.sin(a) * 4.2,
        y,
        z + Math.cos(a) * 4.2,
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
  focus(x, y + 1.52, z, age);
  const turn = clamp((-age - T.lock) / (T.gather - T.lock)) ** 1.61;
  const k = clamp((age + T.gather) * 1.33);
  const fracture = clamp(Math.max(0, age) / 0.28);
  const dial = k * (1 - fracture) ** 2;
  if (dial > 0.002) {
    const size = 3.45 * (0.34 + 0.66 * k) * (1 + fracture * 0.68);
    // When orbiting close to the caster, the separate target dial can pass directly through the lens.
    const top = y + 2.54 + 1.71 * k;
    const depth = -point.set(x, top, z).applyMatrix4(camera.matrixWorldInverse).z;
    const clear = clamp((depth / size - 0.78) * 0.86);
    RITE.veil.face(x, top, z, size, 0.84 * dial * clear, 0.001 + turn * 10.7);
  }
  glass(x, y, z, turn * 3.65, age, k);
  if (age < 0.68) spires(x, z, yaw, age, k);
  if (age >= -0.31) incisions(x, y, z, age);
  if (age >= 0) toll(x, y, z, age);
}
