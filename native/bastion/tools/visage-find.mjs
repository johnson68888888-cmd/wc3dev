// The place on the dense sculpture that a point of the light head stands for.
const CELL = 0.0009;
const NONE = [];
/** What it costs to take the other side of a thin sheet, which is only right where this side was lost. */
const AWAY = 1e-4;
/** The cells about a place, near ones first. */
export const RINGS = [1, 2, 3, 4].map((r) => {
  const line = Array.from({ length: 2 * r + 1 }, (_, i) => i - r);
  return line.flatMap((a) => line.flatMap((b) => line.map((c) => [a, b, c])));
});
const key = (x, y, z) =>
  (Math.floor(x / CELL) + 2048) * 16777216 + (Math.floor(y / CELL) + 2048) * 4096 + Math.floor(z / CELL) + 2048;
function cells(m) {
  const near = new Map();
  for (let i = 0; i < m.x.length; i++) {
    const k = key(m.x[i], m.y[i], m.z[i]);
    const list = near.get(k);
    if (list) list.push(i);
    else near.set(k, [i]);
  }
  return near;
}
/** The faces at each point. Charts keep several copies of one, and any of them leads to its faces. */
function around(m) {
  const starts = new Uint32Array(m.x.length + 1);
  for (const i of m.index) starts[i + 1]++;
  for (let i = 0; i < m.x.length; i++) starts[i + 1] += starts[i];
  const next = starts.slice();
  const faces = new Uint32Array(m.index.length);
  for (let k = 0; k < m.index.length; k++) faces[next[m.index[k]]++] = (k / 3) | 0;
  return { starts, faces };
}
/** Shares of the corners of a face at the place on it below `p`. */
function shares(m, a, b, c, p) {
  const u = [m.x[b] - m.x[a], m.y[b] - m.y[a], m.z[b] - m.z[a]];
  const v = [m.x[c] - m.x[a], m.y[c] - m.y[a], m.z[c] - m.z[a]];
  const w = [p[0] - m.x[a], p[1] - m.y[a], p[2] - m.z[a]];
  const [uu, uv, vv] = [dot(u, u), dot(u, v), dot(v, v)];
  const [wu, wv] = [dot(w, u), dot(w, v)];
  const det = uu * vv - uv * uv;
  if (det < 1e-22) return null;
  const s = (vv * wu - uv * wv) / det;
  const t = (uu * wv - uv * wu) / det;
  return [1 - s - t, s, t];
}
/** `find(p, n)`: three points of the sculpture and their shares, on a face that looks the way of `n`. */
export function nearest(m) {
  const near = cells(m);
  const { starts, faces } = around(m);
  let [best, least] = [-1, 0];
  function weigh(i, p, n) {
    const facing = m.nx[i] * n[0] + m.ny[i] * n[1] + m.nz[i] * n[2];
    const d =
      (m.x[i] - p[0]) ** 2 + (m.y[i] - p[1]) ** 2 + (m.z[i] - p[2]) ** 2 + (1 - facing) * (facing < 0.1 ? AWAY : 4e-7);
    if (d < least) [best, least] = [i, d];
  }
  function closest(p, n) {
    [best, least] = [-1, Number.POSITIVE_INFINITY];
    for (const ring of RINGS) {
      for (const [a, b, c] of ring) {
        const list = near.get(key(p[0] + a * CELL, p[1] + b * CELL, p[2] + c * CELL));
        for (const i of list ?? NONE) weigh(i, p, n);
      }
      if (least < AWAY / 2) break;
    }
    return best;
  }
  /** The face at a point that lies best below `p`. */
  function below(i, p) {
    let [found, off] = [
      [
        [i, i, i],
        [1, 0, 0],
      ],
      -0.6,
    ];
    for (let k = starts[i]; k < starts[i + 1]; k++) {
      const ids = [0, 1, 2].map((c) => m.index[3 * faces[k] + c]);
      const own = shares(m, ...ids, p);
      if (!own || Math.min(...own) <= off) continue;
      off = Math.min(...own);
      found = [ids, own];
    }
    return found;
  }
  return (p, n) => {
    const i = closest(p, n);
    if (i < 0) return null;
    const [ids, own] = below(i, p);
    const all = own.map((t) => Math.max(0, t));
    const sum = all[0] + all[1] + all[2];
    return [ids, all.map((t) => t / sum)];
  };
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
