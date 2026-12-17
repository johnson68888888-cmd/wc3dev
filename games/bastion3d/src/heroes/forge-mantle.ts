// Four silhouettes, in model space. Accent lengths follow the same contact envelope as the held weapon.
import { INK } from '../data/forge-art.ts';
import { FX } from '../fx/particles.ts';
import type { ForgePen } from './forge-pen.ts';

function feather(p: ForgePen, side: number, j: number, k: number): void {
  const v = j / 6;
  const wing = Math.sin(p.time * 2.4 - v) * 0.061 + p.hit * 0.14;
  const x0 = 0.12 + v * 0.14;
  const y0 = -0.22 + v * 0.28;
  const dx = (0.53 + v * 0.34) * (1 + wing * 0.49);
  const dy = -0.41 + v * 1.12 + wing;
  const phase = p.time * 2.6 - j * 0.81;
  for (let i = 0; i <= 20; i++) {
    const u = i / 20;
    const bend = u * (1 - u);
    const x = x0 + dx * u + 0.12 * bend;
    const y = y0 + dy * u - bend * 0.57;
    const z = -0.145 - u * (0.46 - v * 0.22);
    const r = (0.069 + v * 0.031) * Math.sin(Math.PI * u) ** 0.85 * (i % 3 === 1 ? 0.86 : 1);
    const shine = 0.72 + 0.17 * Math.sin(phase - u * 5);
    p.row(!i, x * side, y, z, side * r * (0.44 - dy), r * dx, -r * 0.4, INK.quill, k * shine);
    if (i > 1 && i < 18 && i % 2 === 0) {
      const s = r * side;
      p.row(true, side * x, y, z + 0.012, 0.002, 0.006, 0, INK.sun, k * 0.34);
      p.row(false, side * x + s * (0.14 + dy * 0.91), y - r * dx * 0.8 + dy * 0.043, z, 0, 0, 0, INK.sun, k * 0.06);
      p.row(true, x * side, y, z, side * r * (0.44 - dy), r * dx, -r * 0.4, INK.quill, k * shine);
    }
  }
  if (j % 2 === 0)
    p.glint(side * (x0 + dx), y0 + dy, -0.605 + v * 0.22, 0.051, INK.sun, k * (0.5 + 0.5 * Math.sin(phase)));
}
export function pinions(p: ForgePen, side: number, k: number): void {
  for (let j = 0; j < 7; j++) feather(p, side, j, k);
  for (let j = 0; j < 3; j++) {
    const phase = p.time * 2.9 - j;
    for (let i = 0; i <= 18; i++) {
      const u = i / 18;
      const x = side * (0.14 + u * (0.65 + j * 0.16 + p.hit * 0.14));
      const y = -0.09 + j * 0.062 + u * (0.28 + j * 0.23) - 0.14 * Math.sin(u * 3) + 0.07 * Math.sin(phase - u * 5);
      const w = 0.012 * Math.sin(u * Math.PI);
      p.row(!i, x, y, -0.11 - u * 0.28, -w * side, w, w * 0.67, INK.sun, k * 0.66);
    }
  }
  const f = (p.time * 0.53 + (side > 0 ? 0.5 : 0)) % 1;
  p.mote(FX.embers, side * (0.43 + 0.7 * f), 0.48 * f, -0.3, -0.53, 0.54, k * 0.047);
}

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

export function rime(p: ForgePen, side: number, k: number): void {
  for (let j = 0; j < 6; j++) {
    const u = j / 5;
    const a = 0.46 + j * 2.4 + side * 0.36;
    const x = side * (0.06 + Math.cos(a) * 0.126);
    const z = Math.sin(a) * 0.126;
    const h = (1 - u * 0.59) * (0.411 + 0.033 * Math.sin(p.time * 1.9 + j) + p.hit * 0.1);
    const dx = side * (0.088 + 0.22 * u + 0.085 * Math.sin(j * 9));
    p.ice(x, 0.04, z, dx, h, -0.16 + z, 0.065 - u * 0.033, k);
    const glint = (Math.cos(p.time * 2.6 + j * 1.48) + 1) * 0.5;
    p.glint(x + dx, 0.04 + h, z * 2 - 0.16, 0.06, INK.frost, k * glint ** 6);
  }
  for (let i = 0; i < 8; i++) {
    const u = (p.time * 0.43 + i * 0.3819) % 1;
    const d = side * (0.27 + 0.24 * Math.sin(i * 4) + 0.22 * u);
    const y = 0.51 - u * 1.41;
    const z = -0.13 + Math.cos(i * 4 + p.time) * 0.23;
    p.ice(d, y, z, 0.043 * Math.sin(p.time * 3 + i), 0.067, 0.023, 0.019, k * Math.sin(u * Math.PI));
  }
}
