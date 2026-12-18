// Time-parametric forks, orbiting filaments and incandescent ejecta. No particle simulation per spell.
import { RANK_BURST, ZOMBIE } from '../data/zombies.ts';
import { groundY } from '../world/heights.ts';
import { RITE } from './ritual-batch.ts';
import { TONE } from './ritual-mats.ts';
import { type Ink, ribbonPoint, shard } from './strike-batch.ts';
import { descent, upheaval } from './strike-timing.ts';

export const CHAR = {
  fire: [3.8, 0.41, 0.032],
  gold: [3.6, 1.9, 0.37],
  arc: [0.96, 0.45, 4.5],
  silk: [0.05, 2.3, 1.24],
  frost: [0.23, 1.66, 3.9],
} as const;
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
  const steel = hue === TONE.iron;
  const n = purple ? 15 : steel ? 12 : 21;
  const base = steel ? 0.34 : 0.51;
  for (let i = 0; i < n; i++) {
    const group = Math.floor(i / 3);
    const v = (i * 0.618 + 0.31) % 1;
    const a = group * 2.4 + 0.21 * (i % 3) + Math.sin(15 * group) * 0.27;
    const distance = 0.28 + ((group * 0.619 + i * 0.17) % 1) * 0.62;
    const spread = inner + (r - inner) * distance;
    const k = upheaval(t, distance, v);
    if (k < 0.001) continue;
    const px = x + Math.sin(a) * spread;
    const pz = z + Math.cos(a) * spread;
    const size = purple ? 1.4 + 2.7 * v : base + 1.06 * v;
    const width = (purple ? 0.28 : 0.49 + 0.26 * v) * Math.min(1, k * 3);
    const y = groundY(px, pz);
    RITE.rock.stand(
      px,
      y - size * (1 - k) - 0.11,
      pz,
      width,
      size,
      0.79 - t * 0.73,
      hue,
      a,
      purple ? -0.45 : 0.22 + v * 0.63,
      v - 0.5,
    );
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

/** The priest pulls incandescent fragments into a descending mass. Only the leading shard reaches the ground. */
export function sunfall(x: number, z: number, phase: number, yaw: number): void {
  const t = 1 - (ZOMBIE.hitAt - phase) / 0.38;
  if (t <= 0) return;
  const y = groundY(x, z);
  const d = descent(phase);
  const k = Math.min(1, t * 3.4);
  const h = y + d * 6.29 + 0.28;
  const dx = Math.sin(yaw);
  const dz = Math.cos(yaw);
  const px = x - 3 * dx * d;
  const pz = z - 3 * dz * d;
  const r = RANK_BURST.seal.radius;
  RITE.star.face(x, y + 0.15, z, 1.53, 0.38 * t, TONE.sun);
  RITE.rock.stand(px, h, pz, 0.62 * k, 1.36 * k, 1.16, TONE.magma, yaw - Math.PI, 0.46);
  RITE.wind.stand(px, h - 0.12, pz, 0.41 * k, 1.26 + 2.74 * t, 0.64 * k, TONE.magma, yaw - Math.PI, 0.46);
  RITE.star.face(px, h, pz, 1.32 * k, 0.69 * k, TONE.sun);
  for (let j = 0; j < 9; j++) {
    const a = j * 2.4 + t * 1.6;
    const len = 0.5 + ((j * 0.73) % 1) * 2.3;
    const u = (1.42 - 0.48 * t) * (0.48 + 0.25 * Math.sin(j * 27));
    const bx = px + Math.sin(a) * u - len * 0.25 * dx;
    const bz = pz + Math.cos(a) * u - len * 0.25 * dz;
    const by = h + len * 0.56;
    RITE.column.link(bx, by, bz, bx - len * 0.48 * dx, by + len, bz - len * 0.48 * dz, 0.17 * k, 0.46 * k, TONE.magma);
    const w = k * (0.08 + 0.11 * Math.sin(j * 6.67) ** 2);
    RITE.rock.stand(bx, by, bz, w, w * 1.29, k, TONE.magma, a, j + t * 6.8);
    RITE.star.face(bx, by, bz, 0.23 * k, k, TONE.wind);
    const reach = r * (0.81 + 0.19 * Math.sin(j * 63));
    shard(x, z, j * 2.4, reach, reach * (1 - t), 0.12, 0.24, 0.051, CHAR.fire, 0.72 * t);
  }
}
