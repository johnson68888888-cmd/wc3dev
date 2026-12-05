// 3D simplex noise and fractal sum, deterministic (fixed permutation seed).
import { rng } from './math.ts';

const GRAD = [
  [1, 1, 0],
  [-1, 1, 0],
  [1, -1, 0],
  [-1, -1, 0],
  [1, 0, 1],
  [-1, 0, 1],
  [1, 0, -1],
  [-1, 0, -1],
  [0, 1, 1],
  [0, -1, 1],
  [0, 1, -1],
  [0, -1, -1],
] as const;
const PERM = (() => {
  const r = rng(1337);
  const p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [p[i], p[j]] = [p[j] as number, p[i] as number];
  }
  const out = new Uint8Array(512);
  for (let i = 0; i < 512; i++) out[i] = p[i & 255] as number;
  return out;
})();
const F3 = 1 / 3;
const G3 = 1 / 6;

function corner(gi: number, x: number, y: number, z: number): number {
  let t = 0.6 - x * x - y * y - z * z;
  if (t < 0) return 0;
  const g = GRAD[gi] as readonly [number, number, number];
  t *= t;
  return t * t * (g[0] * x + g[1] * y + g[2] * z);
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
  const P = PERM;
  const s = (x + y + z) * F3;
  const i = Math.floor(x + s);
  const j = Math.floor(y + s);
  const k = Math.floor(z + s);
  const t = (i + j + k) * G3;
  const x0 = x - (i - t);
  const y0 = y - (j - t);
  const z0 = z - (k - t);
  const o = 6 * simplexOrder(x0, y0, z0);
  const [i1, j1, k1] = [ORDER[o] as number, ORDER[o + 1] as number, ORDER[o + 2] as number];
  const [i2, j2, k2] = [ORDER[o + 3] as number, ORDER[o + 4] as number, ORDER[o + 5] as number];
  const ii = i & 255;
  const jj = j & 255;
  const kk = k & 255;
  const g = (a: number, b: number, c: number) =>
    (P[ii + a + (P[jj + b + (P[kk + c] as number)] as number)] as number) % 12;
  return (
    32 *
    (corner(g(0, 0, 0), x0, y0, z0) +
      corner(g(i1, j1, k1), x0 - i1 + G3, y0 - j1 + G3, z0 - k1 + G3) +
      corner(g(i2, j2, k2), x0 - i2 + 2 * G3, y0 - j2 + 2 * G3, z0 - k2 + 2 * G3) +
      corner(g(1, 1, 1), x0 - 1 + 3 * G3, y0 - 1 + 3 * G3, z0 - 1 + 3 * G3))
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
