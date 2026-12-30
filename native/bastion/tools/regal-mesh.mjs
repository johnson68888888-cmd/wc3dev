// The dense side of regal.mjs: reads a mesh, measures its shape on every vertex, and walks its charts texel by texel.
import { readFileSync } from 'node:fs';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

await MeshoptDecoder.ready;
const TYPES = {
  5120: ['getInt8', 1, 127],
  5121: ['getUint8', 1, 255],
  5122: ['getInt16', 2, 32767],
  5123: ['getUint16', 2, 65535],
  5125: ['getUint32', 4, 1],
  5126: ['getFloat32', 4, 1],
};
const WIDTH = { SCALAR: 1, VEC2: 2, VEC3: 3 };

export function read(file) {
  const b = readFileSync(file);
  const length = b.readUInt32LE(12);
  const doc = JSON.parse(b.subarray(20, 20 + length));
  const data = (from = 0, size) => b.subarray(28 + length + from, 28 + length + from + size);
  function view(i) {
    const v = doc.bufferViews[i];
    const e = v.extensions?.EXT_meshopt_compression;
    if (!e) return { bytes: data(v.byteOffset, v.byteLength), stride: v.byteStride };
    const out = new Uint8Array(e.count * e.byteStride);
    MeshoptDecoder.decodeGltfBuffer(out, e.count, e.byteStride, data(e.byteOffset, e.byteLength), e.mode, e.filter);
    return { bytes: out, stride: e.byteStride };
  }
  function column(i, whole) {
    const a = doc.accessors[i];
    const { bytes, stride } = view(a.bufferView);
    const [get, size, top] = TYPES[a.componentType];
    const wide = WIDTH[a.type];
    const from = new DataView(bytes.buffer, bytes.byteOffset + (a.byteOffset ?? 0));
    const rows = Array.from({ length: wide }, () => new (whole ? Uint32Array : Float32Array)(a.count));
    const step = stride ?? wide * size;
    const scale = a.normalized ? 1 / top : 1;
    for (let r = 0; r < wide; r++)
      for (let k = 0; k < a.count; k++) rows[r][k] = from[get](k * step + r * size, true) * scale;
    return rows;
  }
  const { attributes: at, indices, material } = doc.meshes[0].primitives[0];
  const m = doc.materials[material];
  const slots = {
    baseColor: m.pbrMetallicRoughness.baseColorTexture,
    orm: m.pbrMetallicRoughness.metallicRoughnessTexture,
    normal: m.normalTexture,
  };
  const [x, y, z] = column(at.POSITION);
  const [u, v] = column(at.TEXCOORD_0);
  const body = { x, y, z, u, v, index: column(indices, true)[0], values: {} };
  body.ownNormals = () => {
    [body.nx, body.ny, body.nz] = column(at.NORMAL);
  };
  body.picture = (kind) => {
    const v = doc.bufferViews[doc.images[doc.textures[slots[kind].index].source].bufferView];
    return data(v.byteOffset, v.byteLength);
  };
  return body;
}

/** Joins the vertices that the charts keep apart. */
function welded({ x, y, z }) {
  const ids = new Uint32Array(x.length);
  const size = 2 ** Math.ceil(Math.log2(x.length * 2));
  const table = new Int32Array(size).fill(-1);
  const first = new Uint32Array(x.length);
  let count = 0;
  for (let i = 0; i < x.length; i++) {
    const mix = Math.imul(x[i] * 1e5, 73856093) ^ Math.imul(y[i] * 1e5, 19349663) ^ Math.imul(z[i] * 1e5, 83492791);
    let at = (mix ^ (mix >>> 15)) & (size - 1);
    while (true) {
      const to = table[at];
      if (to < 0) {
        first[count] = i;
        table[at] = count;
        ids[i] = count++;
        break;
      }
      const j = first[to];
      if (x[j] === x[i] && y[j] === y[i] && z[j] === z[i]) {
        ids[i] = to;
        break;
      }
      at = (at + 1) & (size - 1);
    }
  }
  return { ids, count };
}
/** Lets rows of values spread over the surface. */
function smoothed(rows, faces, count, rounds) {
  const near = new Uint32Array(count);
  for (let i = 0; i < faces.length; i++) near[faces[i]] += 2;
  return rows.map((row) => {
    let from = row;
    let to = new Float32Array(count);
    const spare = new Float32Array(count);
    for (let r = 0; r < rounds; r++) {
      to.fill(0);
      for (let i = 0; i < faces.length; i += 3) {
        const a = faces[i];
        const b = faces[i + 1];
        const c = faces[i + 2];
        const [p, q, s] = [from[a], from[b], from[c]];
        to[a] += q + s;
        to[b] += p + s;
        to[c] += p + q;
      }
      for (let i = 0; i < count; i++) to[i] = near[i] ? 0.35 * from[i] + (0.65 * to[i]) / near[i] : from[i];
      const old = from === row ? spare : from;
      from = to;
      to = old;
    }
    return from;
  });
}
function normals([x, y, z], faces, count) {
  const out = [0, 1, 2].map(() => new Float32Array(count));
  for (let i = 0; i < faces.length; i += 3) {
    const [a, b, c] = [faces[i], faces[i + 1], faces[i + 2]];
    const [ax, ay, az] = [x[b] - x[a], y[b] - y[a], z[b] - z[a]];
    const [bx, by, bz] = [x[c] - x[a], y[c] - y[a], z[c] - z[a]];
    const n = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
    for (let k = 0; k < 3; k++) {
      out[k][a] += n[k];
      out[k][b] += n[k];
      out[k][c] += n[k];
    }
  }
  for (let i = 0; i < count; i++) {
    const s = 1 / (Math.hypot(out[0][i], out[1][i], out[2][i]) || 1);
    for (let k = 0; k < 3; k++) out[k][i] *= s;
  }
  return out;
}
/**
 * How far each vertex stands out of (+) or lies below (-) its surroundings, in shares of what is usual on this body.
 */
function proud(p, soft, n, count) {
  const out = new Float32Array(count);
  let sum = 0;
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 3; k++) out[i] += (p[k][i] - soft[k][i]) * n[k][i];
    sum += Math.abs(out[i]);
  }
  const usual = (2.2 * sum) / count;
  return out.map((v) => Math.tanh(v / usual));
}

const MAP = 768;
const RAYS = 96;
/** What is far away shades less: arms and wings move, folds and joints stay. In texels of the depth map. */
const REACH = 60;
function samples(p, faces, scale) {
  const out = [[], [], []];
  for (let i = 0; i < faces.length; i += 3) {
    const f = [faces[i], faces[i + 1], faces[i + 2]];
    let long = 0;
    for (let e = 0; e < 3; e++)
      long = Math.max(long, Math.hypot(...p.map((row) => row[f[e]] - row[f[(e + 1) % 3]])) * scale);
    const steps = Math.ceil(long);
    if (steps < 2) continue;
    for (let a = 0; a <= steps; a++)
      for (let b = 0; a + b <= steps; b++)
        for (let k = 0; k < 3; k++)
          out[k].push((p[k][f[0]] * a + p[k][f[1]] * b + p[k][f[2]] * (steps - a - b)) / steps);
  }
  return out;
}
/** The share of the sky that each vertex sees past its own body. */
function shade(p, n, faces, count) {
  const low = p.map((row) => row.reduce((a, b) => Math.min(a, b), Number.POSITIVE_INFINITY));
  const high = p.map((row) => row.reduce((a, b) => Math.max(a, b), Number.NEGATIVE_INFINITY));
  const middle = low.map((v, i) => (v + high[i]) / 2);
  const scale = (MAP / 2 - 3) / (Math.hypot(...low.map((v, i) => high[i] - v)) / 2);
  const extra = samples(p, faces, scale);
  const depth = new Float32Array(MAP * MAP);
  const lost = new Float32Array(count);
  const whole = new Float32Array(count);
  const [nx, ny, nz] = n;
  const [cell, extraCell] = [count, extra[0].length].map((size) => new Uint32Array(size));
  const [away, extraAway] = [count, extra[0].length].map((size) => new Float32Array(size));
  for (let r = 0; r < RAYS; r++) {
    const h = 1 - (2 * r + 1) / RAYS;
    const flat = Math.sqrt(1 - h * h);
    const [c, s] = [Math.cos(r * 2.399963), Math.sin(r * 2.399963)];
    const to = [c * flat, h, s * flat];
    const side = [s, 0, -c];
    const up = [-c * h, flat, -s * h];
    const [mx, my] = [side, up].map((a) => MAP / 2 - scale * (a[0] * middle[0] + a[1] * middle[1] + a[2] * middle[2]));
    const cells = (q, size, cell, away) => {
      const [x, y, z] = q;
      for (let i = 0; i < size; i++) {
        const [px, py, pz] = [x[i] * scale, y[i] * scale, z[i] * scale];
        const u = (side[0] * px + side[1] * py + side[2] * pz + mx + 0.5) | 0;
        const v = (up[0] * px + up[1] * py + up[2] * pz + my + 0.5) | 0;
        cell[i] = v * MAP + u;
        away[i] = to[0] * px + to[1] * py + to[2] * pz;
        if (away[i] > depth[cell[i]]) depth[cell[i]] = away[i];
      }
    };
    depth.fill(-1e9);
    cells(extra, extra[0].length, extraCell, extraAway);
    cells(p, count, cell, away);
    for (let i = 0; i < count; i++) {
      const facing = nx[i] * to[0] + ny[i] * to[1] + nz[i] * to[2];
      if (facing <= 0) continue;
      whole[i] += facing;
      const past = depth[cell[i]] - away[i];
      if (past * facing > 1.4) lost[i] += facing * Math.exp(-past / REACH);
    }
  }
  return lost.map((v, i) => 1 - v / (whole[i] || 1));
}

/** Normals, shade and relief of a sculpture. `dense`: it has millions of triangles. */
export function shapes(body, dense) {
  const { ids, count } = welded(body);
  const faces = body.index.map((i) => ids[i]);
  const p = [body.x, body.y, body.z].map((row) => {
    const out = new Float32Array(count);
    for (let i = 0; i < row.length; i++) out[ids[i]] = row[i];
    return out;
  });
  const n = normals(p, faces, count);
  const near = smoothed(p, faces, count, dense ? 5 : 1);
  const far = smoothed(near, faces, count, dense ? 45 : 5);
  const back = (row) => Float32Array.from(ids, (i) => row[i]);
  const [light] = smoothed([shade(p, n, faces, count)], faces, count, dense ? 6 : 1);
  [body.nx, body.ny, body.nz] = n.map(back);
  body.values = { shade: back(light), fine: back(proud(p, near, n, count)), broad: back(proud(p, far, n, count)) };
}

/** Visits every texel under the charts: visit(texel, a, b, c, weights…, frame). `frame(normal)` gives n, t and b. */
export function raster(body, side, visit) {
  const { x, y, z, u, v, index } = body;
  const f = new Float32Array(9);
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i], index[i + 1], index[i + 2]];
    const u0 = u[a] * side - 0.5;
    const v0 = v[a] * side - 0.5;
    const x1 = u[b] * side - 0.5 - u0;
    const y1 = v[b] * side - 0.5 - v0;
    const x2 = u[c] * side - 0.5 - u0;
    const y2 = v[c] * side - 0.5 - v0;
    // A few faces of Tripo span charts that do not belong together.
    if (Math.max(Math.abs(x1), Math.abs(x2), Math.abs(y1), Math.abs(y2)) > side * 0.045) continue;
    const det = x1 * y2 - x2 * y1;
    if (Math.abs(det) < 1e-8) continue;
    const sign = Math.sign(det);
    const ux = sign * ((x[b] - x[a]) * y2 - (x[c] - x[a]) * y1);
    const uy = sign * ((y[b] - y[a]) * y2 - (y[c] - y[a]) * y1);
    const uz = sign * ((z[b] - z[a]) * y2 - (z[c] - z[a]) * y1);
    const frame = (px, py, pz) => {
      const s = 1 / (Math.hypot(px, py, pz) || 1);
      const [nx, ny, nz] = [px * s, py * s, pz * s];
      const d = nx * ux + ny * uy + nz * uz;
      const [tx, ty, tz] = [ux - nx * d, uy - ny * d, uz - nz * d];
      const long = Math.hypot(tx, ty, tz);
      if (long < 1e-12) return;
      [f[0], f[1], f[2]] = [nx, ny, nz];
      [f[3], f[4], f[5]] = [tx / long, ty / long, tz / long];
      f[6] = sign * (ny * f[5] - nz * f[4]);
      f[7] = sign * (nz * f[3] - nx * f[5]);
      f[8] = sign * (nx * f[4] - ny * f[3]);
      return f;
    };
    const right = Math.min(side - 1, Math.floor(u0 + Math.max(0, x1, x2)));
    const bottom = Math.min(side - 1, Math.floor(v0 + Math.max(0, y1, y2)));
    for (let q = Math.max(0, Math.ceil(v0 + Math.min(0, y1, y2))); q <= bottom; q++)
      for (let p = Math.max(0, Math.ceil(u0 + Math.min(0, x1, x2))); p <= right; p++) {
        const k = ((p - u0) * y2 - (q - v0) * x2) / det;
        const l = ((q - v0) * x1 - (p - u0) * y1) / det;
        if (Math.min(k, l, 1 - k - l) < -1e-6) continue;
        visit(q * side + p, a, b, c, 1 - k - l, k, l, frame);
      }
  }
}
