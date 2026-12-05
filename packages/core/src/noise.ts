// 3D simplex noise and fractal sum, deterministic (fixed permutation seed).
import { rng } from './math.ts';

/** The 12 gradient directions (edge midpoints of a cube), one component per table. */
const GX = Int8Array.of(1, -1, 1, -1, 1, -1, 1, -1, 0, 0, 0, 0);
const GY = Int8Array.of(1, 1, -1, -1, 0, 0, 0, 0, 1, -1, 1, -1);
const GZ = Int8Array.of(0, 0, 0, 0, 1, 1, -1, -1, 1, 1, -1, -1);
const PERM = (() => {
  const r = rng(1337);
  const p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  const out = new Uint8Array(512);
  for (let i = 0; i < 512; i++) out[i] = p[i & 255];
  return out;
})();
/** Gradient index per permutation entry. */
const PERM12 = PERM.map((v) => v % 12);
const F3 = 1 / 3;
const G3 = 1 / 6;

function corner(gi: number, x: number, y: number, z: number): number {
  let t = 0.6 - x * x - y * y - z * z;
  if (t < 0) return 0;
  t *= t;
  return t * t * (GX[gi] * x + GY[gi] * y + GZ[gi] * z);
}

/** Offsets of the second and third simplex corners, (i1, j1, k1, i2, j2, k2) per order of x0, y0, z0. */
const ORDER = Int8Array.of(
  1,
  0,
  0,
  1,
  1,
  0,
  1,
  0,
  0,
  1,
  0,
  1,
  0,
  0,
  1,
  1,
  0,
  1,
  0,
  0,
  1,
  0,
  1,
  1,
  0,
  1,
  0,
  0,
  1,
  1,
  0,
  1,
  0,
  1,
  1,
  0,
);
function simplexOrder(x: number, y: number, z: number): number {
  if (x >= y) {
    if (y >= z) return 0;
    return x >= z ? 1 : 2;
  }
  if (y < z) return 3;
  return x < z ? 4 : 5;
}

/** Simplex noise, roughly in [-1, 1]. */
export function noise3(x: number, y: number, z: number): number {
  const s = (x + y + z) * F3;
  const i = Math.floor(x + s);
  const j = Math.floor(y + s);
  const k = Math.floor(z + s);
  const t = (i + j + k) * G3;
  const x0 = x - (i - t);
  const y0 = y - (j - t);
  const z0 = z - (k - t);
  const o = 6 * simplexOrder(x0, y0, z0);
  const i1 = ORDER[o];
  const j1 = ORDER[o + 1];
  const k1 = ORDER[o + 2];
  const i2 = ORDER[o + 3];
  const j2 = ORDER[o + 4];
  const k2 = ORDER[o + 5];
  const ii = i & 255;
  const jj = j & 255;
  const kk = k & 255;
  const g0 = PERM12[ii + PERM[jj + PERM[kk]]];
  const g1 = PERM12[ii + i1 + PERM[jj + j1 + PERM[kk + k1]]];
  const g2 = PERM12[ii + i2 + PERM[jj + j2 + PERM[kk + k2]]];
  const g3 = PERM12[ii + 1 + PERM[jj + 1 + PERM[kk + 1]]];
  return (
    32 *
    (corner(g0, x0, y0, z0) +
      corner(g1, x0 - i1 + G3, y0 - j1 + G3, z0 - k1 + G3) +
      corner(g2, x0 - i2 + 2 * G3, y0 - j2 + 2 * G3, z0 - k2 + 2 * G3) +
      corner(g3, x0 - 1 + 3 * G3, y0 - 1 + 3 * G3, z0 - 1 + 3 * G3))
  );
}

/** Fractal Brownian motion over noise3 with o octaves. */
export function fbm3(x: number, y: number, z: number, o = 4): number {
  let a = 0.5;
  let f = 1;
  let s = 0;
  for (let i = 0; i < o; i++) {
    s += a * noise3(x * f, y * f, z * f);
    f *= 2.03;
    a *= 0.5;
  }
  return s;
}
