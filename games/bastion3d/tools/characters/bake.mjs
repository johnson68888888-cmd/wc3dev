// Project the native colour, material and relief along the remeshed surface normals.
import fs from 'node:fs';
import { sharp } from './deps.mjs';

const buf = (n, T) => new T(fs.readFileSync(`work/${n}.bin`).buffer);
const pos = buf('pos', Float32Array);
const norm = buf('norm', Float32Array);
const uv = buf('uv', Float32Array);
const ind = buf('idx', Uint32Array);
const mesh = JSON.parse(fs.readFileSync('mesh.json'));
const size = Number(process.env.SIZE);
const pixels = size * size;
const color = Buffer.alloc(pixels * 3);
const mask = Buffer.alloc(pixels);
const relief = Buffer.alloc(pixels);
const cell = 320;
const head = new Int32Array(1 << 26);
const next = new Int32Array(42000000);
const tri = new Int32Array(next.length);
function hash(x, y, z) {
  return x + 208 + 416 * (y + 16 + 352 * (z + 200));
}
function grid(x) {
  return Math.floor(x * cell);
}
function indexMesh() {
  let q = 0;
  for (let i = 0; i < ind.length; i += 3) {
    const a = 3 * ind[i];
    const b = 3 * ind[i + 1];
    const c = 3 * ind[i + 2];
    const lx = grid(Math.min(pos[a], pos[b], pos[c]));
    const hx = grid(Math.max(pos[a], pos[b], pos[c]));
    const ly = grid(Math.min(pos[a + 1], pos[b + 1], pos[c + 1]));
    const hy = grid(Math.max(pos[a + 1], pos[b + 1], pos[c + 1]));
    const lz = grid(Math.min(pos[a + 2], pos[b + 2], pos[c + 2]));
    const hz = grid(Math.max(pos[a + 2], pos[b + 2], pos[c + 2]));
    for (let x = lx; x <= hx; x++)
      for (let y = ly; y <= hy; y++)
        for (let z = lz; z <= hz; z++) {
          const h = hash(x, y, z);
          tri[++q] = i;
          next[q] = head[h];
          head[h] = q;
        }
  }
  console.log('index', q);
  if (q >= next.length) throw Error('index overflow');
}
let best;
let uf;
let vf;
let nx;
let ny;
let nz;
let hits = 0;
let missing = 0;
function probe(x, y, z, dx, dy, dz, h) {
  for (let k = head[h]; k; k = next[k]) {
    const i = tri[k];
    const a = 3 * ind[i];
    const b = 3 * ind[i + 1];
    const c = 3 * ind[i + 2];
    const ex = pos[b] - pos[a];
    const ey = pos[b + 1] - pos[a + 1];
    const ez = pos[b + 2] - pos[a + 2];
    const fx = pos[c] - pos[a];
    const fy = pos[c + 1] - pos[a + 1];
    const fz = pos[c + 2] - pos[a + 2];
    const px = dy * fz - dz * fy;
    const py = dz * fx - dx * fz;
    const pz = dx * fy - dy * fx;
    const det = ex * px + ey * py + ez * pz;
    if (det >= -1e-14) continue;
    const tx = x - pos[a];
    const ty = y - pos[a + 1];
    const tz = z - pos[a + 2];
    const u = (tx * px + ty * py + tz * pz) / det;
    if (u < 0 || u > 1) continue;
    const qx = ty * ez - tz * ey;
    const qy = tz * ex - tx * ez;
    const qz = tx * ey - ty * ex;
    const v = (dx * qx + dy * qy + dz * qz) / det;
    if (v < 0 || u + v > 1) continue;
    const d = Math.abs((fx * qx + fy * qy + fz * qz) / det);
    if (d >= best) continue;
    best = d;
    const r = 1 - u - v;
    const A = 2 * ind[i];
    const B = 2 * ind[i + 1];
    const C = 2 * ind[i + 2];
    uf = r * uv[A] + u * uv[B] + v * uv[C];
    vf = r * uv[A + 1] + u * uv[B + 1] + v * uv[C + 1];
    nx = r * norm[a] + u * norm[b] + v * norm[c];
    ny = r * norm[a + 1] + u * norm[b + 1] + v * norm[c + 1];
    nz = r * norm[a + 2] + u * norm[b + 2] + v * norm[c + 2];
  }
}
function trace(x, y, z, dx, dy, dz, side) {
  let X = grid(x);
  let Y = grid(y);
  let Z = grid(z);
  const sx = Math.sign(dx) * side;
  const sy = Math.sign(dy) * side;
  const sz = Math.sign(dz) * side;
  const ax = 1 / (cell * Math.abs(dx));
  const ay = 1 / (cell * Math.abs(dy));
  const az = 1 / (cell * Math.abs(dz));
  let tx = Math.abs(X + (sx > 0 ? 1 : 0) - x * cell) * ax;
  let ty = Math.abs(Y + (sy > 0 ? 1 : 0) - y * cell) * ay;
  let tz = Math.abs(Z + (sz > 0 ? 1 : 0) - z * cell) * az;
  for (let i = 0; i < 17; i++) {
    if (Math.min(tx, ty, tz) > best) break;
    if (tx <= ty && tx <= tz) {
      X += sx;
      tx += ax;
    } else if (ty <= tz) {
      Y += sy;
      ty += ay;
    } else {
      Z += sz;
      tz += az;
    }
    probe(x, y, z, dx, dy, dz, hash(X, Y, Z));
  }
}
let src;
let W;
let orm;
const mr = Buffer.alloc(pixels * 3);
function sample(k, x, y, z, a, b, c) {
  const l = 1 / Math.hypot(a, b, c);
  const dx = a * l;
  const dy = b * l;
  const dz = c * l;
  best = 0.024;
  probe(x, y, z, dx, dy, dz, hash(grid(x), grid(y), grid(z)));
  trace(x, y, z, dx, dy, dz, 1);
  trace(x, y, z, dx, dy, dz, -1);
  if (best >= 0.024) {
    missing++;
    if (!nearest(x, y, z)) return;
  }
  hits++;
  mask[k] = 1;
  const U = Math.max(0, Math.min(W - 1.01, uf * W - 0.5));
  const V = Math.max(0, Math.min(W - 1.01, vf * W - 0.5));
  const p = (Math.floor(U) + Math.floor(V) * W) * 3;
  const u = U % 1;
  const v = V % 1;
  for (let c = 0; c < 3; c++) {
    const i = p + c;
    const j = i + 3 * W;
    mr[k * 3 + c] = orm[i];
    color[k * 3 + c] = Math.round(
      (src[i] * (1 - u) + src[i + 3] * u) * (1 - v) + (src[j] * (1 - u) + src[j + 3] * u) * v,
    );
  }
  relief[k] = Math.min(255, Math.max(0, 128 + 95 * (ny * 0.83 + nx * 0.25 + nz * 0.46)));
}
function render(a, b, c) {
  const [A, N, t] = a;
  const [B, M, s] = b;
  const [C, L, r] = c;
  const x = t[0] * size - 0.5;
  const y = (1 - t[1]) * size - 0.5;
  const ex = (s[0] - t[0]) * size;
  const ey = (t[1] - s[1]) * size;
  const fx = (r[0] - t[0]) * size;
  const fy = (t[1] - r[1]) * size;
  const det = ex * fy - ey * fx;
  if (Math.abs(det) < 1e-9) return;
  const hiX = Math.min(size - 1, x + Math.max(0, ex, fx));
  const hiY = Math.min(size - 1, y + Math.max(0, ey, fy));
  for (let j = Math.max(0, Math.ceil(y + Math.min(0, ey, fy))); j <= hiY; j++) {
    for (let i = Math.max(0, Math.ceil(x + Math.min(0, ex, fx))); i <= hiX; i++) {
      const u = ((i - x) * fy - (j - y) * fx) / det;
      const v = ((j - y) * ex - (i - x) * ey) / det;
      const w = 1 - u - v;
      if (u < 0 || v < 0 || w < 0) continue;
      sample(
        i + j * size,
        w * A[0] + u * B[0] + v * C[0],
        w * A[1] + u * B[1] + v * C[1],
        w * A[2] + u * B[2] + v * C[2],
        w * N[0] + u * M[0] + v * L[0],
        w * N[1] + u * M[1] + v * L[1],
        w * N[2] + u * M[2] + v * L[2],
      );
    }
  }
}
function copyPixel(k, m, d) {
  mask[k] = d + 1;
  relief[k] = relief[m];
  for (let j = 0; j < 3; j++) {
    mr[3 * k + j] = mr[3 * m + j];
    color[3 * k + j] = color[3 * m + j];
  }
}
function pad() {
  for (let d = 1; d <= 15; d++) {
    for (let k = size + 1; k < pixels - size - 1; k++) {
      if (mask[k]) continue;
      for (const offset of [1, -1, size, -size]) {
        const m = k + offset;
        if (mask[m] && mask[m] <= d) {
          copyPixel(k, m, d);
          break;
        }
      }
    }
  }
}
async function main() {
  const img = sharp('work/source.jpg');
  const meta = await img.metadata();
  W = meta.width;
  if (meta.height !== W) throw Error('aspect');
  src = await img.removeAlpha().raw().toBuffer();
  orm = await sharp('work/mr.jpg').resize(W, W).removeAlpha().raw().toBuffer();
  indexMesh();
  for (let i = 0; i < mesh.length; i += 3) render(mesh[i], mesh[i + 1], mesh[i + 2]);
  console.log({ hits, missing });
  pad();
  fs.writeFileSync('mr.bin', mr);
  fs.writeFileSync('color.bin', color);
  fs.writeFileSync('relief.bin', relief);
}
await main();
function checkCell(result, h, x, y, z) {
  for (let k = head[h]; k; k = next[k]) {
    for (let j = 0; j < 3; j++) {
      const i = ind[tri[k] + j];
      const d = (pos[i * 3] - x) ** 2 + (pos[i * 3 + 1] - y) ** 2 + (pos[i * 3 + 2] - z) ** 2;
      if (d < result.min) {
        result.min = d;
        result.hit = i;
      }
    }
  }
}
function scan(result, r, X, Y, Z, x, y, z) {
  for (let a = -r; a <= r; a++)
    for (let b = -r; b <= r; b++)
      for (let c = -r; c <= r; c++) {
        if (r > 1 && Math.max(Math.abs(a), Math.abs(b), Math.abs(c)) < r) continue;
        checkCell(result, hash(X + a, Y + b, Z + c), x, y, z);
      }
}
function nearest(x, y, z) {
  const result = { min: Number.POSITIVE_INFINITY, hit: -1 };
  const X = grid(x);
  const Y = grid(y);
  const Z = grid(z);
  for (let r = 1; r <= 7; r++) {
    scan(result, r, X, Y, Z, x, y, z);
    if (result.min < (r / cell) ** 2) break;
  }
  const { hit } = result;
  if (hit === -1) return false;
  uf = uv[hit * 2];
  vf = uv[hit * 2 + 1];
  nx = norm[hit * 3];
  ny = norm[hit * 3 + 1];
  nz = norm[hit * 3 + 2];
  return true;
}
