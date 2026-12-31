// The body and the head of a queen, cut anew from the five million triangles of her sculpture (visage.mjs). Both share
// the points along the cut, so nothing opens between them, and both keep the joints of the body they replace.
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
import { RINGS } from './visage-find.mjs';

await MeshoptSimplifier.ready;
const SPLIT = 0.045;
const MAP = 2048;

/** Scale and shift of each axis that lay the sculpture (`raw`) on the body bound to the joints (`rig`). */
export function laid(raw, rig) {
  const key = (u, v) => Math.round(u * 8192) * 16384 + Math.round(v * 8192);
  const at = new Map();
  for (let i = 0; i < raw.u.length; i++) at.set(key(raw.u[i], raw.v[i]), i);
  const pairs = [];
  for (let i = 0; i < rig.u.length; i++) {
    const j = at.get(key(rig.u[i], rig.v[i]));
    if (j !== undefined) pairs.push([j, i]);
  }
  return ['x', 'y', 'z'].map((k) => {
    let [a, b, aa, ab] = [0, 0, 0, 0];
    for (const [j, i] of pairs) {
      a += raw[k][j];
      b += rig[k][i];
      aa += raw[k][j] ** 2;
      ab += raw[k][j] * rig[k][i];
    }
    const n = pairs.length;
    const slope = (n * ab - a * b) / (n * aa - a * a);
    return [slope, (b - slope * a) / n];
  });
}
/** Which triangle of the rigged body lies at a place of the shared picture. */
function charted({ u, v, index }) {
  const map = new Int32Array(MAP * MAP).fill(-1);
  for (let f = 0; f < index.length; f += 3) {
    const [a, b, c] = [index[f], index[f + 1], index[f + 2]];
    const xs = [u[a], u[b], u[c]].map((t) => t * MAP - 0.5);
    const ys = [v[a], v[b], v[c]].map((t) => t * MAP - 0.5);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    // A few old faces span charts that do not belong together.
    if (Math.max(x1 - x0, y1 - y0) > MAP * SPLIT) continue;
    for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(MAP - 1, Math.ceil(y1)); y++)
      for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(MAP - 1, Math.ceil(x1)); x++) {
        const k = shares(xs, ys, x, y);
        if (k && Math.min(...k) > -0.35) map[y * MAP + x] = f;
      }
  }
  return map;
}
function shares(xs, ys, x, y) {
  const det = (xs[1] - xs[0]) * (ys[2] - ys[0]) - (xs[2] - xs[0]) * (ys[1] - ys[0]);
  if (Math.abs(det) < 1e-9) return null;
  const b = ((x - xs[0]) * (ys[2] - ys[0]) - (xs[2] - xs[0]) * (y - ys[0])) / det;
  const c = ((xs[1] - xs[0]) * (y - ys[0]) - (x - xs[0]) * (ys[1] - ys[0])) / det;
  return [1 - b - c, b, c];
}
/** Points of the rigged body by cells, for what its picture does not tell. */
function cells(rig, size) {
  const map = new Map();
  const key = (x, y, z) => `${Math.floor(x / size)},${Math.floor(y / size)},${Math.floor(z / size)}`;
  for (let i = 0; i < rig.x.length; i++) {
    const k = key(rig.x[i], rig.y[i], rig.z[i]);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(i);
  }
  return (p) => {
    for (const ring of RINGS) {
      const found = ring.flatMap(([a, b, c]) => map.get(key(p[0] + a * size, p[1] + b * size, p[2] + c * size)) ?? []);
      if (found.length) return found.reduce((a, b) => (off(rig, b, p) < off(rig, a, p) ? b : a));
    }
    return -1;
  };
}
const off = (m, i, p) => (m.x[i] - p[0]) ** 2 + (m.y[i] - p[1]) ** 2 + (m.z[i] - p[2]) ** 2;
/** The joints that hold a point of the sculpture: `held(p, u, v)` gives rows of [joint, share]. */
export function holder(rig) {
  const map = charted(rig);
  const near = cells(rig, 0.25);
  return (p, u, v) => {
    const spot = Math.min(MAP - 1, Math.floor(v * MAP)) * MAP + Math.min(MAP - 1, Math.floor(u * MAP));
    const f = map[spot];
    let from;
    if (f >= 0) {
      const ids = [0, 1, 2].map((k) => rig.index[f + k]);
      const k = shares(
        ids.map((i) => rig.u[i] * MAP),
        ids.map((i) => rig.v[i] * MAP),
        u * MAP,
        v * MAP,
      ).map((t) => Math.max(0, Math.min(1, t)));
      const at = ['x', 'y', 'z'].map((c) => ids.reduce((s, i, q) => s + rig[c][i] * k[q], 0) / (k[0] + k[1] + k[2]));
      if (Math.hypot(...at.map((t, q) => t - p[q])) < 0.4) from = ids.map((i, q) => [i, k[q]]);
    }
    from ??= [[near(p), 1]];
    const sum = new Map();
    for (const [i, share] of from)
      for (let q = 0; q < 4; q++) {
        const w = rig.weight[4 * i + q] * share;
        if (w > 0) sum.set(rig.joint[4 * i + q], (sum.get(rig.joint[4 * i + q]) ?? 0) + w);
      }
    const rows = [...sum].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const all = rows.reduce((s, [, w]) => s + w, 0);
    return rows.map(([j, w]) => [j, w / all]);
  };
}

const places = (m) => {
  const out = new Float32Array(3 * m.x.length);
  for (let i = 0; i < m.x.length; i++) out.set([m.x[i], m.y[i], m.z[i]], 3 * i);
  return out;
};
/** The first of all points at the same place. */
function first(at) {
  const seen = new Map();
  const ids = new Uint32Array(at.length / 3);
  for (let i = 0; i < ids.length; i++) {
    const k = `${at[3 * i]},${at[3 * i + 1]},${at[3 * i + 2]}`;
    if (!seen.has(k)) seen.set(k, i);
    ids[i] = seen.get(k);
  }
  return ids;
}
/** Only the points in use, numbered anew. `ids`: which they were. */
export function packed(index) {
  const map = new Map();
  const out = Uint32Array.from(index, (i) => {
    if (!map.has(i)) map.set(i, map.size);
    return map.get(i);
  });
  return { index: out, ids: Uint32Array.from(map.keys()) };
}
/** Places and directions of some points of a mesh. */
export const rows = (raw, ids) => {
  const pick = (row) => Float32Array.from(ids, (i) => row[i]);
  return { x: pick(raw.x), y: pick(raw.y), z: pick(raw.z), nx: pick(raw.nx), ny: pick(raw.ny), nz: pick(raw.nz) };
};
const part = (at, ids, wide) => {
  const out = new Float32Array(ids.length * wide);
  for (let i = 0; i < ids.length; i++) for (let k = 0; k < wide; k++) out[wide * i + k] = at[wide * ids[i] + k];
  return out;
};
/** Never over `lock`ed points, and along the seams of the picture only where `uv` is given. */
function reduced(index, at, lock, uv, triangles, normal) {
  const { index: own, ids } = packed(index);
  const attrs = uv ? part(uv, ids, 2) : part(normal, ids, 3);
  const [out, error] = MeshoptSimplifier.simplifyWithAttributes(
    own,
    part(at, ids, 3),
    3,
    attrs,
    uv ? 2 : 3,
    uv ? [1.2, 1.2] : [0.12, 0.12, 0.12],
    lock ? Uint8Array.from(ids, (i) => lock[i]) : null,
    3 * triangles,
    1,
  );
  return { index: Uint32Array.from(out, (i) => ids[i]), error };
}
const PARTS = ['body', 'hair', 'face'];
/** Cuts the sculpture into `body`, `hair` (with the crown) and `face`: lists of corners of the sculpture, each with
 * the triangles it may have. `where(x, y, z)` names the part of a place, in the metres of the sculpture. */
export function parted(raw, where, budget) {
  const at = places(raw);
  const uv = new Float32Array(2 * raw.u.length);
  for (let i = 0; i < raw.u.length; i++) uv.set([raw.u[i], raw.v[i]], 2 * i);
  const normal = new Float32Array(at.length);
  for (let i = 0; i < raw.x.length; i++) normal.set([raw.nx[i], raw.ny[i], raw.nz[i]], 3 * i);
  // The face goes through the first pass untouched: it takes its shape from every point of the sculpture.
  const kept = Uint8Array.from(raw.x, (x, i) => (where(x, raw.y[i], raw.z[i]) === 'face' ? 1 : 0));
  const all = reduced(Uint32Array.from(raw.index), at, kept, uv, budget.first).index;
  const same = first(at);
  const lists = { body: [], hair: [], face: [] };
  const sides = new Uint8Array(raw.x.length);
  for (let f = 0; f < all.length; f += 3) {
    const ids = [all[f], all[f + 1], all[f + 2]];
    const side = where(...[0, 1, 2].map((k) => ids.reduce((s, i) => s + at[3 * i + k], 0) / 3));
    for (const i of ids) sides[same[i]] |= 1 << PARTS.indexOf(side);
    // The head gets charts of its own, so its old seams do not count.
    lists[side].push(...(side === 'body' ? ids : ids.map((i) => same[i])));
  }
  // A point between two parts stays where it is.
  const lock = Uint8Array.from(same, (i) => (sides[i] & (sides[i] - 1) ? 1 : 0));
  const out = { at, normal };
  for (const side of PARTS) {
    if (!lists[side].length) continue;
    const seams = side === 'body' ? uv : null;
    const { index, error } = reduced(Uint32Array.from(lists[side]), at, lock, seams, budget[side], normal);
    out[side] = index;
    console.log(side, lists[side].length / 3, 'to', index.length / 3, 'triangles, off by', error.toFixed(5));
  }
  return out;
}
