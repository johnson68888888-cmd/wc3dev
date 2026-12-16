// Time-parametric forks, orbiting filaments and incandescent ejecta. No particle simulation per spell.
import { TAU } from '@wc3dev/core';
import { RANK_BURST } from '../data/zombies.ts';
import { groundY } from '../world/heights.ts';
import { RITE } from './ritual-batch.ts';
import { TONE } from './ritual-mats.ts';
import { type Ink, ribbonPoint } from './strike-batch.ts';

export const CHAR = {
  fire: [3.8, 0.41, 0.032],
  gold: [3.6, 1.9, 0.37],
  arc: [0.96, 0.45, 4.5],
  silk: [0.05, 2.3, 1.24],
  frost: [0.23, 1.66, 3.9],
} as const;
const sat = (n: number) => Math.min(1, Math.max(0, n));
export function fork(
  x: number,
  y: number,
  z: number,
  tx: number,
  ty: number,
  tz: number,
  seed: number,
  w: number,
  color: Ink,
  alpha: number,
): void {
  const dx = tx - x;
  const dz = tz - z;
  const dy = ty - y;
  const yaw = Math.atan2(dx, dz);
  const co = Math.cos(yaw);
  const si = Math.sin(yaw);
  const len = Math.hypot(dx, dz, dy);
  const f = seed * 38.5;
  for (let k = 0; k <= 28; k++) {
    const t = k / 28;
    const window = Math.sin(t * Math.PI);
    const side =
      window * len * (0.026 * Math.sin(k * 19.8 + f) + 0.057 * Math.sin(k * 0.44 + f) + 0.016 * Math.cos(k * 4.07 + f));
    const h = window * len * (0.014 * Math.sin(k * 3.35 + f) + 0.051 * Math.sin(k * 0.32));
    const width = w * (1.15 - 0.7 * t) * (0.92 + 0.25 * Math.sin(k * 6.7 + seed));
    ribbonPoint(
      k === 0,
      x + dx * t + side * co,
      y + dy * t + h,
      z + dz * t - side * si,
      co * width,
      width * 0.63,
      -si * width,
      color,
      alpha,
    );
  }
}

export function helix(
  x: number,
  y: number,
  z: number,
  angle: number,
  r: number,
  h: number,
  span: number,
  w: number,
  color: Ink,
  alpha: number,
): void {
  for (let i = 0; i <= 32; i++) {
    const t = i / 32;
    const a = angle - span * t;
    const dx = Math.sin(a);
    const dz = Math.cos(a);
    const s = r * (1 - 0.26 * t);
    const width = w * Math.sin(Math.PI * t) ** 0.7;
    ribbonPoint(
      i === 0,
      x + dx * s,
      y + t * h,
      z + dz * s,
      dx * width,
      width * 0.76,
      dz * width,
      color,
      alpha * (1 - t * t),
    );
  }
}

export function eject(x: number, z: number, r: number, t: number, hue: number, pieces: number, height: number): void {
  const tint = hue === TONE.rift ? CHAR.arc : hue === TONE.venom ? CHAR.silk : CHAR.gold;
  const y = groundY(x, z);
  for (let j = 0; j < pieces; j++) {
    const a = j * 2.39996;
    const u = t * (1.05 + ((j * 0.703) % 1) * 0.87);
    if (u > 1) continue;
    const d = r * (0.2 + u * (0.44 + ((j * 0.368) % 1) * 0.42));
    const peak = height * (0.27 + 0.73 * ((j * 0.892) % 1));
    const px = x + d * Math.sin(a);
    const pz = z + d * Math.cos(a);
    const py = y + 0.15 + 4 * u * (1 - u) * peak;
    const width = (0.08 + 0.06 * Math.sin(j * 31.1)) * (1 - u);
    const tail = 0.021 + u * 0.036;
    ribbonPoint(true, px, py, pz, width, 0, width * 0.64, tint, 1 - u * u);
    ribbonPoint(
      false,
      px - r * tail * Math.sin(a),
      py - tail * 4 * (1 - 2 * u) * peak,
      pz - r * tail * Math.cos(a),
      0,
      0,
      0,
      tint,
      0,
    );
    if (j % 3 === 0) RITE.star.face(px, py, pz, width * 2.2, 1 - u, hue);
  }
}

export function rupture(x: number, z: number, r: number, t: number, hue: number, inner = 0): void {
  const purple = hue === TONE.rift;
  const n = purple ? 21 : 13;
  for (let i = 0; i < n; i++) {
    const a = (TAU * (i + 0.17 * Math.sin(i * 38))) / n;
    const v = (i * 0.618 + 0.31) % 1;
    const spread = inner + (r - inner) * (0.59 + 0.34 * v);
    const up = sat((t - 0.12 * v) * 5.4);
    const collapse = sat((t - 0.39 - 0.18 * v) * 2.72);
    const k = (1 - (1 - up) ** 3) * (1 - collapse ** 2);
    if (k < 0.001) continue;
    const px = x + Math.sin(a) * spread;
    const pz = z + Math.cos(a) * spread;
    const size = purple ? 1.35 + 2.8 * v : 0.61 + 1.48 * v;
    const width = (0.34 + 0.48 * v) * Math.min(1, k * 3);
    const y = groundY(px, pz);
    RITE.rock.stand(px, y - size * (1 - k) - 0.11, pz, width, size, 1.12 - t, hue, a, 0.12 + v * 0.41, 0.11);
    RITE.rock.stand(
      px + width * Math.cos(a),
      y - 0.08,
      pz - width * Math.sin(a),
      width * 0.64,
      size * k * 0.53,
      0.84 - t * 0.7,
      hue,
      a,
      0.49,
      -0.47,
    );
    if (i % 2 === 0) RITE.star.face(px, y + 0.32, pz, 0.9, k * 0.68, hue);
  }
}

/** Open the eclipse at the locked target. The impact continues the same pose at full charge. */
export function umbra(x: number, z: number, t: number): void {
  if (t <= 0) return;
  const y = groundY(x, z);
  const k = Math.sqrt(t);
  const r = RANK_BURST.seal.radius;
  RITE.globe.face(x, y + 4.86, z, 1.65 * k, k, TONE.sun);
  RITE.seal.stand(x, y + 0.11, z, r, 1, 0.66 * k, TONE.sun);
  for (let j = 0; j < 2; j++)
    helix(x, y + 0.09, z, j * Math.PI + t * 3.33, r * 0.86, 3.75 * k, 3.43, 0.056, CHAR.gold, t * 0.76);
}
