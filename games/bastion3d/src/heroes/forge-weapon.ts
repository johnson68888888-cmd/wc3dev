// Socket coordinates in metres, before mountProp scale. Keep hot cores narrow so the GLB's steel still reads.
import { INK } from '../data/forge-art.ts';
import { FX } from '../fx/particles.ts';
import type { ForgePen } from './forge-pen.ts';

function bowLight(p: ForgePen, k: number): void {
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      const r = 0.021 * Math.sin(t * Math.PI) ** 0.6;
      const x = 0.16 * t - 0.138 * Math.sin(5.2 * t) * (1 - t);
      const roll = 7.2 * t - p.time * 3.6;
      const gap = 0.068 * Math.sin(Math.PI * t);
      p.row(!i, x + gap * Math.sin(roll), side * t * 0.658, gap * Math.cos(roll), r, 0, r * 0.7, INK.sun, k * 0.84);
    }
    const u = (p.time * 0.89) % 1;
    p.mote(FX.embers, 0.16 * u - 0.138 * Math.sin(5.2 * u) * (1 - u), side * u * 0.658, 0, 0.18, 0.19, 0.065 * k);
    p.glint(0.16, side * 0.65, 0, 0.085 + p.hit * 0.093, INK.sun, k);
    p.row(true, 0.16, side * 0.65, 0, 0.007, 0, 0.008, INK.sun, k);
    p.row(false, 0.19, 0, 0, 0.004, 0, 0.004, INK.sun, k * (0.26 + 0.66 * p.hit));
  }
}

function hammerLight(p: ForgePen, k: number): void {
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i <= 8; i++) {
      const a = ((i + 0.5) * Math.PI) / 4;
      const r = 0.014 + 0.005 * Math.cos(p.time * 7 + i);
      p.row(!i, side * 0.236, 0.44 + 0.127 * Math.sin(a), 0.089 * Math.cos(a), r, 0, 0, INK.furnace, k * 0.75);
    }
    p.flame(side * 0.155, 0.537, 0, 0.22 + p.hit * 0.25, 0.076, side, k);
    p.mote(FX.sparks, side * 0.194, 0.53, 0, 1.2, 0.28, 0.089 * k);
  }
}
const corners = [
  [0, -0.494, 0.094],
  [0.199, -0.313, 0.085],
  [0.274, -0.06, 0.066],
  [0.303, 0.35, 0.074],
  [0.13, 0.403, 0.099],
  [0, 0.476, 0.105],
] as const;
export function shieldLight(p: ForgePen, k: number): void {
  for (let side = -1; side <= 1; side += 2) {
    for (let j = 1; j < corners.length; j++) {
      const s = corners[j - 1];
      const f = corners[j];
      for (let i = 0; i <= 6; i++) {
        const t = i / 6;
        const y = s[1] + (f[1] - s[1]) * t;
        const x = s[0] + (f[0] - s[0]) * t;
        const z = s[2] + (f[2] - s[2]) * t;
        const pulse = (0.5 + 0.5 * Math.cos(y * 7 - p.time * 4)) ** 3;
        const r = 0.009 + pulse * 0.012;
        p.row(!i, x * side, y, z, r * side, y * r * 1.7, 0.008, INK.furnace, k * (0.18 + 0.5 * pulse + 0.25 * p.hit));
      }
    }
    p.glint(side * 0.035, 0.129, 0.13, 0.023, INK.coal, k * 0.64);
  }
}

// A sharp red cutting edge and a ragged wake. Use the katana's curved tip, not the centre of its bounds.
function crimsonEdge(p: ForgePen, k: number): void {
  for (let j = 0; j < 3; j++) {
    const speed = j === 1 ? 4 : 6;
    const width = j === 0 ? 1 : 0.69;
    const intensity = Number(j !== 0);
    for (let i = 0; i <= 22; i++) {
      const u = i / 22;

      const edge = 0.043 + 0.062 * u ** 4;
      const env = Math.sin(u * Math.PI);
      const a = p.time * speed - u * 8 + j * 2.4;
      const x = edge + intensity * env * (0.073 * Math.sin(a) - 0.052);
      const z = intensity * 0.055 * Math.cos(a) * env;
      const w = (0.014 + 0.011 * env) * width;
      p.row(!i, x, 0.27 + u * 1.023, z, w * 0.7, 0, w, INK.blood, k * (j === 0 ? 0.89 : 0.52 * env));
    }
  }
  p.mote(FX.wisps, 0.099, 1.29, 0, 0.41, 0.21, 0.18 * k);
}
// Catch both cutting edges, keeping a dark strip down the middle so the engraved metal reads.
function coldSteel(p: ForgePen, side: number, k: number): void {
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    const x = (0.058 + 0.046 * (1 - t) ** 9) * (1 - t ** 17);
    const chill = Math.sin(11 * t - 4.2 * p.time + side);
    const r = 0.012 + 0.007 * chill + 0.018 * p.hit;
    p.row(!i, x * side, 0.306 + 1.035 * t, 0, side * r, 0, r * 0.83, INK.frostfire, k * (0.87 + 0.12 * chill));
  }
  const t = (p.time * 0.76 + side * 0.16 + 1) % 1;
  p.glint(side * 0.064, 0.33 + 0.93 * t, 0, 0.054 + 0.065 * p.hit, INK.frost, k * Math.sin(Math.PI * t));
}
function frostEdge(p: ForgePen, k: number): void {
  coldSteel(p, 1, k);
  coldSteel(p, -1, k);
  for (let j = 0; j < 3; j++) {
    const phase = p.time * (1.85 + j * 0.6) + j * 2.39;
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const a = t * 8.5 - phase;
      const f = Math.sin(Math.PI * t);
      const x = -0.04 - 0.017 * j + Math.sin(a) * f * (0.036 + 0.05 * j);
      const z = 0.092 * f * Math.cos(a);
      const r = (0.031 + j * 0.023) * f;
      p.row(!i, x, 0.26 + t * 1.09, z, r, 0, r * 0.48, INK.veil, k * (0.7 + 0.26 * Math.sin(a)));
    }
    const t = (p.time * 0.75 + j / 3) % 1;
    p.mote(FX.souls, 0.029 * Math.sin(phase), 0.26 + 1.06 * t, 0, 0.32, 0.23, k * 0.145);
  }
  p.glint(0, 1.339, 0, 0.108, INK.frost, k);
}

export const forgeWeapon = { watcher: bowLight, iron: hammerLight, blademaster: crimsonEdge, lichking: frostEdge };
