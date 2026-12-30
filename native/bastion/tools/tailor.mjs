// Offline stretch limits for cloth sewn into a single mesh. Panels split by UV seams move together.
// The constraints only shorten implausibly long edges. Normal movement, folds and weapon sockets remain free.
import * as T from 'three';
import { foldNormal } from '../../../experiments/godot-siege/baker.mjs';

const value = Float32Array.from({ length: 65536 }, (_, i) => T.DataUtils.fromHalfFloat(i));
export function positions(data, offset, points) {
  let at = offset;
  for (let i = 0; i < points.length; i += 3, at += 4) {
    points[i] = value[data[at]];
    points[i + 1] = value[data[at + 1]];
    points[i + 2] = value[data[at + 2]];
  }
}
function distance(p, i, j) {
  const x = p[i] - p[j];
  const y = p[i + 1] - p[j + 1];
  const z = p[i + 2] - p[j + 2];
  return Math.sqrt(x * x + y * y + z * z);
}
function seams(p, bind) {
  const ids = new Map();
  const n = p.length / 3;
  const v = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    const j = i * 3;
    const k = [p[j], p[j + 1], p[j + 2], bind[j], bind[j + 1], bind[j + 2]].join('/');
    if (!ids.has(k)) ids.set(k, j);
    v[i] = ids.get(k);
  }
  return v;
}

function limits(p, bind, ix) {
  const v = seams(p, bind);
  const box = new T.Box3().setFromArray(p);
  const height = box.max.y - box.min.y;
  const unique = new Set();
  const a = [];
  const b = [];
  const length = [];
  for (let i = 0; i < ix.length; i++) {
    const u = v[ix[i]];
    const w = v[ix[i % 3 === 2 ? i - 2 : i + 1]];
    const key = Math.min(u, w) * p.length + Math.max(u, w);
    if (u === w || unique.has(key)) continue;
    unique.add(key);
    const l = distance(p, u, w);
    const start = distance(bind, u, w);
    const rest = Math.max(l, Math.min(start, l * 1.2 + height * 0.003));
    a.push(u);
    b.push(w);
    length.push(Math.min(rest * 1.68 + height * 0.003, rest + height * 0.035));
  }
  return { a: Uint32Array.from(a), b: Uint32Array.from(b), length: Float32Array.from(length), height, v };
}

// Gauss-Seidel projection over the seam graph. Keeping the displacement local leaves planting and grip alone.
function relax(p, { a, b, length, height }, apply) {
  let worst = 0;
  for (let k = 0; k < a.length; k++) {
    const i = a[k];
    const j = b[k];
    const l = length[k];
    const x = p[i] - p[j];
    const y = p[i + 1] - p[j + 1];
    const z = p[i + 2] - p[j + 2];
    const dd = x * x + y * y + z * z;
    if (dd <= l * l) continue;
    const d = Math.sqrt(dd);
    if (d - l > worst) worst = d - l;
    if (!apply) continue;
    const shift = (0.5 * (d - l)) / d;
    p[i] -= x * shift;
    p[i + 1] -= y * shift;
    p[i + 2] -= z * shift;
    p[j] += x * shift;
    p[j + 1] += y * shift;
    p[j + 2] += z * shift;
  }
  return worst / height;
}

export function normalAt(bits, n) {
  const index = (bits & 32767) - 1024 + (bits & 32768 ? 30720 : 0);
  const x = Math.floor(index / 247) / 123 - 1;
  const y = (index % 247) / 123 - 1;
  const z = 1 - Math.abs(x) - Math.abs(y);
  if (z >= 0) return n.set(x, y, z).normalize();
  return n.set((1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1), z).normalize();
}

function normals(ix, p) {
  const output = new Float32Array(p.length);
  const a = new T.Vector3();
  const b = new T.Vector3();
  const c = new T.Vector3();
  for (let i = 0; i < ix.length; i += 3) {
    a.fromArray(p, ix[i] * 3);
    b.fromArray(p, ix[i + 1] * 3).sub(a);
    c.fromArray(p, ix[i + 2] * 3).sub(a);
    b.cross(c);
    for (let j = i; j < i + 3; j++) {
      const k = ix[j] * 3;
      output[k] += b.x;
      output[k + 1] += b.y;
      output[k + 2] += b.z;
    }
  }
  return output;
}

// Rotate the artist's split normals by the local surface change instead of smoothing hard edges away.
export function store(data, offset, ix, start, p) {
  let at = offset;
  const from = normals(ix, start);
  const to = normals(ix, p);
  const a = new T.Vector3();
  const b = new T.Vector3();
  const n = new T.Vector3();
  const q = new T.Quaternion();
  for (let i = 0; i < p.length; i += 3, at += 4) {
    for (let j = 0; j < 3; j++) if (start[i + j] !== p[i + j]) data[at + j] = T.DataUtils.toHalfFloat(p[i + j]);
    a.fromArray(from, i).normalize();
    b.fromArray(to, i).normalize();
    if (a.dot(b) > 0.99995 || !a.lengthSq() || !b.lengthSq()) continue;
    normalAt(data[at + 3], n).applyQuaternion(q.setFromUnitVectors(a, b));
    data[at + 3] = foldNormal(n);
  }
}

function reunite(p, source, fabric, strength) {
  const n = p.length / 3;
  for (let j = 0; j < n; j++) {
    const i = fabric.v[j];
    if (i === j * 3 || distance(source, i, j * 3) > fabric.height * 0.002) continue;
    for (let c = 0; c < 3; c++) p[j * 3 + c] = p[i + c];
  }
  if (strength < 1) for (let i = 0; i < p.length; i++) p[i] = source[i] + (p[i] - source[i]) * strength;
}

export function tailor(g, ix, data, rest = 60) {
  const n = g.n;
  const p = new Float32Array(n * 3);
  const source = new Float32Array(n * 3);
  const stride = g.width * g.rows * 4;
  positions(data, stride * rest, p);
  positions(data, 0, source);
  const fabric = limits(p, source, ix);
  let corrected = 0;
  for (let f = 0; f < g.poses; f++) {
    const at = stride * f;
    positions(data, at, p);
    const over = relax(p, fabric, false);
    if (over < 0.009) continue;
    source.set(p);
    const strength = T.MathUtils.smoothstep(over, 0.009, 0.023);
    for (let j = 0; j < 256; j++) {
      const remaining = relax(p, fabric, true);
      if (remaining < 0.002 || (j >= 27 && remaining < 0.006)) break;
    }
    reunite(p, source, fabric, strength);
    store(data, at, ix, source, p);
    corrected++;
  }
  return corrected;
}
