// Armour silhouettes, in model space. Accent lengths follow the same contact envelope as the held weapon.
import { INK } from '../data/forge-art.ts';
import { FX } from '../fx/particles.ts';
import type { ForgePen } from './forge-pen.ts';

/** Drops swell at the point of a sword, let go and fall. */
function drip(p: ForgePen, x: number, y: number, z: number, seed: number, k: number): void {
  const t = (p.time * 0.8 + seed * 0.62) % 1;
  const fall = Math.max(0, t - 0.45);
  const top = y - 2.6 * fall * fall;
  const long = 0.045 + 0.3 * fall;
  const r = 0.014 * Math.min(1, t * 3);
  const fade = k * Math.min(1, 6 * (1 - t));
  p.row(true, x, top, z, 0, 0, 0, INK.gore, fade);
  p.row(false, x, top - long * 0.72, z, r, 0, r * 0.6, INK.gore, fade);
  p.row(false, x, top - long, z, 0, 0, 0, INK.gore, fade);
}

// The scabbard ends open outward as the cut lands. The points never cross in front of the wielder.
export function bloodSwords(p: ForgePen, side: number, k: number): void {
  for (let j = 0; j < 2; j++) {
    const phase = p.time * 2.46 + j * 1.57;
    const a = 0.11 + 0.21 * j + p.hit * 0.53 + 0.043 * Math.sin(phase);
    const s = Math.sin(a);
    const c = Math.cos(a);
    const x = 0.63 + 0.34 * j + 0.28 * p.hit;
    const y = 0.29 - j * 0.32 + 0.073 * Math.cos(phase);
    const z = -0.33 + j * 0.071;
    const len = 1.18 - j * 0.29;
    const centre = len * 0.5 - 0.11;
    p.relic(
      'blade',
      side * (x - s * centre),
      y - c * centre,
      z - (0.16 * centre) / len,
      (len + 0.22) * Math.min(1, k * 3),
      -side * a,
      Math.atan2(0.16, len),
    );
    p.glint(side * x, y, z + 0.01, 0.093, INK.blood, k);
    // a string of blood winds down the blade, beaded as it runs
    for (let i = 0; i <= 18; i++) {
      const u = i / 18;
      const bead = 0.6 + 0.4 * Math.sin(17 * u - p.time * 5);
      const r = 0.021 * bead * Math.sin(Math.PI * u) ** 0.6;
      const d = 0.078 * Math.sin(8 * u - phase) * Math.sin(Math.PI * u) ** 0.5;
      p.row(
        !i,
        side * (x - s * u * len + d),
        y - c * u * len,
        z - 0.16 * u + 0.061 * Math.cos(8 * u - phase),
        r,
        0,
        r * 0.5,
        INK.gore,
        k,
      );
    }
    drip(p, side * (x - s * len), y - c * len, z - 0.16, j + (side > 0 ? 0.37 : 0), k);
    p.mote(FX.wisps, side * (x - s * len + 0.052), y - c * len, z - 0.16, -0.38, 0.29, 0.118 * k);
  }
}

export function vents(p: ForgePen, side: number, k: number): void {
  const f = p.time;
  for (let j = 0; j < 5; j++) {
    const h = 0.306 + 0.142 * Math.sin(9 * j + side) + 0.17 * p.hit;
    p.flame(side * (j * 0.05 - 0.016), 0.09, -0.074 - j * 0.02, h, 0.083, j * 3.1 + side, k * 0.6);
  }
  for (let i = 0; i < 13; i++) {
    const u = (f * (0.72 + i * 0.041) + i * 0.618) % 1;
    const x = side * (0.11 + 0.085 * Math.sin(i * 3.7) + u * u * (0.46 + 0.29 * Math.sin(i * 5)));
    const y = 0.12 + u * (0.78 + 0.27 * Math.sin(i * 6.9)) - u * u * 0.2;
    const r = 0.005 + 0.004 * Math.cos(i * 5.71);
    p.row(true, x, y, -0.11 - u * 0.29, r, 0, r, INK.coal, k * (1 - u * u));
    p.row(false, x - side * u * 0.045, y - 0.061, -0.09 - u * 0.29, 0, 0, 0, INK.furnace, 0);
  }
}

// Keep a trace of frost at the boots, independent of the moving cloak.
export function groundMist(p: ForgePen, side: number, k: number): void {
  for (let j = 0; j < 3; j++) {
    const phase = p.time * (2.24 + j * 0.37) + side * 1.37 + j * 2.31;
    for (let i = 0; i <= 14; i++) {
      const u = i / 14;
      const wave = phase - 7 * u;
      const drift = 0.052 * Math.sin(wave) + 0.019 * Math.sin(phase * 1.2 - u * 14);
      const x = side * (0.19 + 0.073 * j + (0.22 + p.hit * 0.14) * u + drift);
      const y = 0.074 + (1 - u) ** 2 * (0.77 - 0.125 * j) + 0.046 * Math.sin(wave);
      const z = -0.178 - u * (0.55 - j * 0.21) + drift;
      const r = (0.128 + 0.134 * u) * Math.sin(u * Math.PI);
      p.row(!i, x, y, z, side * r * (1 - u), r * u, r * 0.48, INK.vapor, k * (0.36 + 0.21 * p.hit));
    }
  }
  for (let i = 0; i < 8; i++) {
    const phase = i * 4.72 + side * 1.32;
    const u = (p.time * 0.51 + i * 0.3819 + side * 0.07 + 1) % 1;
    const d = side * (0.26 + 0.13 * Math.sin(phase) + u * (0.17 + 0.08 * Math.cos(phase)));
    const y = (1 - u) * (0.88 + 0.19 * Math.sin(phase * 2));
    const z = -0.13 + Math.cos(phase + p.time) * 0.24 - u * 0.15;
    p.ice(d, y, z, 0.017 * Math.sin(p.time * 3 + i), 0.022, 0.012, 0.008, k * Math.sin(u * Math.PI));
  }
}
