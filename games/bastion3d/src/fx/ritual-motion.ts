// Time-parametric forks, orbiting filaments and incandescent ejecta. No particle simulation per spell.
import { type Ink, ribbonPoint } from './strike-batch.ts';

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
