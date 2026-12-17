// Wind-torn soul fire streams out of the knight's cloak, well behind the arms and the sword.
import { INK, FROST_WAKE as WAKE } from '../data/forge-art.ts';
import { FX } from '../fx/particles.ts';
import { ribbonPoint } from '../fx/strike-batch.ts';
import type { ForgePen } from './forge-pen.ts';
import type { FrostTrace } from './frost-trace.ts';

// Stream outwards from the folds, then rise. Narrow hot cores break up faster than the blue outer plumes.
function plume(p: ForgePen, side: number, j: number, k: number): void {
  const core = j >= 7;
  const seed = j * 2.4 + side * 0.84;
  const strand = (j % 7) / 6;
  const t = p.time * (3.07 + 0.47 * Math.cos(seed)) + seed;
  const gust = 0.6 + 0.23 * Math.sin(t) + 0.18 * Math.sin(1.58 * t);
  const length = 0.32 + 0.36 * strand + 0.143 * Math.cos(seed + 0.7) + 0.2 * p.hit;
  const rise = 0.75 - 0.23 * strand + 0.54 * gust + 0.31 * p.hit;
  const y0 = -0.96 - strand * 0.31 + 0.12 * Math.sin(t * 0.71) + 0.18 * p.hit;
  const z0 = -0.216 - strand * 0.26;
  const flow = p.time * 4.41 + side * 2.41 + strand * 2.8;
  const width = core ? 0.073 : 0.19;
  const ink = core ? INK.frostfire : INK.soul;
  const alpha = core ? 0.13 + 0.48 * gust : 0.72;
  const tilt = Math.sin(seed) * 0.52;
  const lift = 1.22 + 0.39 * Math.sin(t * 0.63 + seed);
  for (let i = 0; i <= 23; i++) {
    const u = i / 23;
    const wave = flow - u * 8.61;
    const f = Math.sin(Math.PI * u);
    const whirl = 0.15 * Math.sin(wave) + 0.084 * Math.sin(t - u * 10.3);
    const gusts = Math.sin(t * 1.2 - u * 20);
    const x = 0.19 + length * (1 - (1 - u) ** 2) + u * (0.068 * gust + whirl) + 0.042 * f * gusts;
    const y = y0 + rise * u ** lift - 0.07 * f + f * 0.094 * Math.sin(t - u * 7.7);
    const z = z0 - 0.34 * u + 0.112 * u * Math.sin(seed + u * 8.1);
    const r = width * f ** 0.81 * (0.84 + 0.35 * Math.cos(wave * 1.6) + 0.21 * gusts);
    const height = 0.5 + 0.32 * Math.sin(t - 8.1 * u) + 0.18 * gusts;
    const edge = k * alpha * (0.15 + height + 0.23 * p.hit) * (1 - u ** 4) * Math.min(1, u * 4);
    p.row(!i, side * x, y, z, -side * r * u, r * (1 - u), r * tilt, ink, edge);
  }
}

export function soulMantle(p: ForgePen, side: number, k: number): void {
  for (let i = 0; i < 14; i++) plume(p, side, i, k);
  for (let i = 0; i < 14; i++) {
    const seed = i * 4.713 + side;
    const a = p.time * (0.62 + 0.21 * Math.cos(seed)) + i * 0.61 + 0.18 * side + 1;
    const u = a % 1;
    const x = side * (0.53 + 0.19 * Math.sin(seed) + 0.38 * u + 0.13 * Math.sin(6 * u + seed));
    const y = -1.17 + 1.46 * u + 0.16 * Math.sin(i * 1.32);
    const z = -0.38 + 0.12 * Math.cos(6 * u + seed) - u * 0.38;
    const f = k * Math.sin(u * Math.PI);
    const r = 0.008 + 0.006 * Math.sin(seed + p.time * 6);
    p.ice(x, y, z, side * 0.03, 0.057, 0.031, r, f);
    if (i % 4 === 0) p.glint(x, y + 0.048, z, 0.047, INK.frost, f ** 4);
  }
  const u = Math.sin(p.time * 7.42 + side);
  p.mote(FX.souls, side * (0.68 + 0.13 * u), -0.85 + 0.17 * u, -0.46, 1.06, 0.69, 0.23 * k);
}

// Each cross-section runs along the blade, with a narrow secondary thread just inside the cutting edge.
export function frostArc(trace: FrostTrace, p: ForgePen, k: number): void {
  if (trace.count < 2) return;
  for (let j = 0; j < 2; j++) {
    const ink = j === 0 ? INK.wake : INK.frostfire;
    const power = j === 0 ? k * 0.85 : k * 0.79;
    for (let i = 0; i < trace.count; i++) {
      const f = trace.recent(i);
      const age = (p.time - f.time) / WAKE.span;
      const fade = 1 - age;
      const width = j === 0 ? 0.345 * fade ** 0.69 : 0.036 * fade;
      const d = j === 0 ? 1.018 - width : 0.79 + 0.084 * age + 0.037 * Math.sin(age * 8);
      const ox = f.origin.x + f.axis.x * d;
      const oy = f.origin.y + f.axis.y * d;
      const oz = f.origin.z + f.axis.z * d;
      ribbonPoint(!i, ox, oy, oz, f.axis.x * width, f.axis.y * width, f.axis.z * width, ink, power * fade);
    }
  }
}
