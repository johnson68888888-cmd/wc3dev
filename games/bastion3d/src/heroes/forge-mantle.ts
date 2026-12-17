// Armour silhouettes, in model space. Accent lengths follow the same contact envelope as the held weapon.
import { INK } from '../data/forge-art.ts';
import { FX } from '../fx/particles.ts';
import type { ForgePen } from './forge-pen.ts';

// The scabbard ends open outward as the cut lands. The points never cross in front of the wielder.
export function bloodSwords(p: ForgePen, side: number, k: number): void {
  for (let j = 0; j < 2; j++) {
    const phase = p.time * 2.46 + j * 1.57;
    const a = 0.11 + 0.21 * j + p.hit * 0.34 + 0.043 * Math.sin(phase);
    const s = Math.sin(a);
    const c = Math.cos(a);
    const x = 0.63 + 0.34 * j + 0.22 * p.hit;
    const y = 0.29 - j * 0.32 + 0.073 * Math.cos(phase);
    const z = -0.33 + j * 0.071;
    const len = 1.18 - j * 0.29;
    const w = 0.047 - j * 0.011;
    for (let i = 0; i <= 14; i++) {
      const u = i / 14;
      const b = u * len;
      const r = w * (u < 0.13 ? 1.18 : u < 0.74 ? 1 - u * 0.36 : (1 - u) * 2.87);
      p.row(
        !i,
        side * (x - s * b + 0.052 * u ** 4),
        y - c * b,
        z - 0.16 * u,
        side * r * c,
        -r * s,
        r * (0.19 + Math.sin(phase) * 0.52),
        INK.steel,
        k,
      );
    }
    for (let d = -1; d <= 1; d += 2) {
      const h = d * side;
      p.row(true, side * x, y, z, 0.009, 0.025, 0, INK.steel, k);
      p.row(false, side * x + 0.077 * h, y - 0.077 * d * s, z, 0.012, 0.021, 0, INK.steel, k);
      p.row(false, side * x + 0.133 * h, y - 0.065 - 0.133 * d * s, z, 0, 0, 0, INK.steel, k);
    }
    p.row(true, side * x, y, z, 0.016, 0, 0.014, INK.steel, k);
    p.row(false, side * (x + s * 0.22), y + c * 0.22, z, 0.009, 0, 0.011, INK.steel, k);
    p.glint(side * x, y, z + 0.01, 0.093, INK.blood, k);
    for (let i = 0; i <= 14; i++) {
      const u = i / 14;
      const r = 0.013 * Math.sin(Math.PI * u);
      const d = 0.075 * Math.sin(7 * u - phase) * Math.sin(Math.PI * u) + 0.052 * u ** 4;
      p.row(
        !i,
        side * (x - s * u * len + d),
        y - c * u * len,
        z - 0.16 * u + 0.061 * Math.cos(7 * u - phase),
        r,
        0,
        r * 0.5,
        INK.blood,
        k,
      );
    }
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

// Drag mist off the hem and let fine ice fall beneath the gauntlets, leaving the pauldrons clear.
export function rime(p: ForgePen, side: number, k: number): void {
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
      p.row(
        !i,
        x,
        y,
        z,
        side * r * (1 - u),
        r * u,
        r * 0.48,
        INK.vapor,
        k * (0.37 + 0.19 * Math.sin(wave) + 0.21 * p.hit),
      );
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
