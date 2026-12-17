// Hammer ejecta and frost shards share a clock with the secondary damage front.

import { groundY as floor } from '../world/heights.ts';
import { clip, hues } from './awakening-ink.ts';
import type { ForgeWave } from './awakening-waves.ts';
import { RITE as R } from './ritual-batch.ts';
import { ribbonPoint as pen } from './strike-batch.ts';

const { sin, cos, min, PI } = Math;

const fall = (v: number): number => clip(1 - v);
const ramp = clip;

export function molten(w: ForgeWave, r: number, stride: number): void {
  for (let n = 0; n < 19; n += stride) fissure(w, n);
  compression(w, r);
  const { x, z, yaw, t } = w;
  for (let n = 0; n < 42; n += stride) {
    const a = yaw + n * 2.4;
    const k = w.rand(n + 42);
    const b = w.rand(n + 86);
    const ttl = 0.34 + 0.36 * b;
    const age = t - k * 0.075;
    const p = age / ttl;
    if (p <= 0 || p > 1) continue;
    const d = 0.23 + (1.28 + 1.84 * k) * p;
    const dx = x + d * sin(a);
    const dz = z + d * cos(a);
    const h = (0.38 + 1.82 * b) * p * (1 - p) * 4;
    const size = (0.044 + 0.099 * w.rand(n + 37)) * min(1, (1 - p) * 7);
    R.rock.stand(
      dx,
      floor(dx, dz) + h,
      dz,
      size,
      size * (1.08 + k),
      0.04 + 0.6 * (1 - p) ** 2,
      0,
      a + t * 7,
      p * 11 + 3 * k,
      k * 5 + p * 9,
    );
  }
}

function compression(w: ForgeWave, r: number): void {
  const { x, z, yaw, t } = w;
  // Broken, short-lived gold compression fronts, with a dark iron trail.
  const hot = fall((t - 0.11) / 0.15);
  if (hot)
    for (let n = 0; n < 9; n++) {
      const a = yaw + n * 2.4;
      const b = 0.28 + 0.5 * w.rand(84 + n);
      const d = r * (0.83 + 0.17 * w.rand(230 + n));
      for (let j = 0; j <= 12; j++) {
        const f = j / 12;
        const an = a + f * b;
        const u = sin(an);
        const v = cos(an);
        const wave = sin(PI * f);
        const dx = x + u * d;
        const dz = z + v * d;
        const size = (0.063 + 0.048 * wave) * hot * wave;
        pen(
          !j,
          dx,
          floor(dx, dz) + 0.14 + 0.16 * wave,
          dz,
          size * u,
          0.04 * wave,
          size * v,
          hues[0],
          wave * hot * 0.91,
        );
      }
    }
}
function fissure(w: ForgeWave, n: number): void {
  const { x, z, yaw } = w;
  const ang = yaw + n * 2.4 + w.rand(n + 7) * 0.28;
  const u = sin(ang);
  const v = cos(ang);
  const k = w.rand(n + 32);
  const d = (0.35 + 0.59 * w.rand(n + 21)) * w.r;
  const age = w.front(d);
  if (age <= 0) return;
  const expand = 1 - fall(age / 0.087) ** 2;
  const heat = fall((age - 0.04) / 0.41);
  const top = (0.25 + 0.67 * k) * expand * fall((age - 0.1) / 0.34) ** 1.5;
  const dx = x + u * d;
  const dz = z + v * d;
  const h = floor(dx, dz);
  if (top > 0.012) {
    const b = (0.22 + 0.33 * w.rand(n + 189)) * min(1, top * 3.6);
    R.rock.stand(
      dx,
      h - 0.095,
      dz,
      b,
      top + 0.09,
      0.025 + 0.51 * heat,
      0,
      ang,
      0.2 + 0.64 * w.rand(n + 17),
      k * 0.9 - 0.45,
    );
    R.rock.stand(
      dx - v * 0.28,
      h - 0.055,
      dz + u * 0.28,
      b * 0.56,
      top * 0.56,
      0.08 + 0.39 * heat,
      0,
      ang + 0.35,
      0.36,
      0.2,
    );
  }

  steamJet(w, n, age, dx, dz, h, k, u, v);
}
function steamJet(
  w: ForgeWave,
  n: number,
  age: number,
  dx: number,
  dz: number,
  h: number,
  k: number,
  u: number,
  v: number,
): void {
  const steam = age / (0.37 + 0.21 * w.rand(n + 51));
  if (steam < 1) {
    const rise = 0.12 + steam * (0.38 + 0.66 * k);
    R.vapor.face(
      dx + 0.4 * steam * u,
      h + rise,
      dz + 0.4 * steam * v,
      0.47 + steam * 0.91,
      steam,
      1 + w.rand(n + 12) * 0.97,
    );
    if (n % 3 !== 0)
      R.vapor.face(
        dx - 0.13 * u,
        h + rise * 0.84,
        dz - 0.13 * v,
        0.61 + 0.15 * k,
        steam * 1.37,
        0.02 + w.rand(n + 78) * 0.94,
      );
  }
}

export function icicles(w: ForgeWave, r: number, stride: number): void {
  const { x, z, yaw, t } = w;
  const right = cos(yaw);
  const along = sin(yaw);
  // A blue-white gash under the greatsword. Three staggered fractures grow from it.
  for (let j = -1; j <= 1; j++) {
    const fade = fall((t - 0.11) / 0.39);
    for (let n = 0; n <= 30; n++) {
      const f = n / 30;
      const l = -min(0.77, r * 0.5) + (min(0.77, r * 0.5) + r) * f;
      const sw = sin(PI * f);
      const b = 0.095 * (j === 0 ? 1 : 0.33) * fade * sw;
      const s = j * (0.072 + f * 0.45) + sin(16 * f + j) * 0.054;
      const dx = x + along * l + s * right;
      const dz = z + right * l - s * along;
      pen(!n, dx, floor(dx, dz) + 0.14 + sw * 0.12, dz, b * right, b * 0.78, -b * along, hues[3], fade * sw);
    }
  }

  for (let n = 0; n < 12; n++) spire(w, n, along, right);
  for (let n = 0; n < 39; n += stride) {
    const a = yaw + n * 2.4;
    const k = w.rand(n + 37);
    const d = 0.82 + 1.68 * w.rand(n + 111);
    const q = (w.front(d) + 0.008) / 0.49;
    if (q < 0 || q >= 1) continue;
    const l = d + q * (0.22 + 0.88 * w.rand(n + 32));
    const dx = x + sin(a) * l;
    const dz = z + cos(a) * l;
    const size = (0.012 + 0.038 * w.rand(n + 14)) * fall((q - 0.65) / 0.35);
    const h = 0.16 + q * (1 - q) * 4 * (0.48 + k * 1.36);
    R.prism.stand(
      dx,
      floor(dx, dz) + h,
      dz,
      size,
      size * (1.87 + k * 3),
      0.52 + fall(q) * 0.44,
      12 + k,
      a + q * 4,
      k * 5 + q * 6,
      k * 9 + q * 5,
    );
  }
}

function spire(w: ForgeWave, n: number, along: number, right: number): void {
  const { x, z, yaw } = w;
  const side = n % 2 ? 1 : -1;
  const k = w.rand(n + 53);
  const step = Math.floor(n / 2);
  const l = step * 0.476 - 0.44 + w.rand(n + 9) * 0.27;
  const sideways = side * (0.43 + 0.16 * step + 0.32 * k);
  const a = yaw + side * (0.08 + 0.69 * k);
  const d = Math.hypot(l, sideways);
  const age = w.front(d);
  if (age < 0) return;
  const dx = x + l * along + sideways * right;
  const dz = z + l * right - sideways * along;
  const h = floor(dx, dz);
  const q = age / (0.56 + w.rand(n + 32) * 0.1);
  if (q >= 1) return;
  const v = 1 - fall(q / 0.22) ** 3;
  const drop = ramp((q - 0.47) / 0.53) ** 1.58;
  const power = spirePower(k, side, step);
  const rise = power * v * (1 - drop);
  const energy = (0.58 + fall(q / 0.36) * 0.46) * fall((q - 0.77) / 0.24);
  const b = (0.287 + 0.16 * w.rand(15 + n)) * min(1, v * 2) * (1 - drop);
  const lean = 0.23 + 0.43 * w.rand(n + 71);
  R.prism.stand(dx, h - 0.054, dz, b, rise, energy, 12 + k, a, lean, side * 0.17);
  R.prism.stand(
    dx - 0.18 * sin(a),
    h - 0.056,
    dz - 0.18 * cos(a),
    b * 0.57,
    rise * 0.66,
    energy * 0.93,
    12 + k + 0.44,
    a + side * 0.5,
    lean * 0.57,
    -side * 0.19,
  );
  R.prism.stand(
    dx + 0.14 * sin(a),
    h - 0.06,
    dz + 0.14 * cos(a),
    b * 0.5,
    rise * 0.53,
    energy * 0.86,
    12 + k + 0.11,
    a + side * 0.25,
    lean + 0.36,
    side * 0.32,
  );
  R.vapor.face(dx, h + 0.18 + 0.35 * q, dz, 0.67 + q * 0.79, q, 2.07 + k * 0.86);
  if (q < 0.28) R.star.face(dx, h + 0.25, dz, 0.49, fall(q / 0.28) * 0.35, 4);
}
function spirePower(k: number, side: number, step: number): number {
  return (1.09 + 0.96 * k) * (side === 1 ? 1.24 : 0.69) * (step === 5 ? 0.68 : 1);
}
