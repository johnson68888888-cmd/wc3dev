// A stretch of wall seen from both sides: the picture showed one face only, and the model has a plain slab behind it.
// Whatever lies behind the middle is cut away and the front stands there once more, mirrored.
const NAMES = ['POSITION', 'NORMAL', 'TEXCOORD_0'];

/** `deep`: how thick the finished wall is, in the measure of the mesh. Its face looks along +Z. */
export function twin(p, deep) {
  const from = NAMES.map((name) => p.getAttribute(name));
  const sizes = from.map((a) => a.getElementSize());
  const cut = from[0].getMax([])[2] - deep / 2;
  const old = from.map((a) => a.getArray());
  const rows = from.map(() => []);
  const row = (i) => old.map((a, k) => Array.from(a.subarray(i * sizes[k], (i + 1) * sizes[k])));
  const push = (v) => {
    for (const [k, part] of v.entries()) rows[k].push(...part);
    return rows[0].length / 3 - 1;
  };
  const kept = new Map();
  const whole = (i) => {
    if (!kept.has(i)) kept.set(i, push(row(i)));
    return kept.get(i);
  };
  const edges = new Map();
  /** Where the edge between two corners meets the middle. */
  const crossing = (i, j) => {
    const [a, b] = i < j ? [i, j] : [j, i];
    const key = `${a},${b}`;
    if (!edges.has(key)) {
      const [u, v] = [row(a), row(b)];
      const t = (cut - u[0][2]) / (v[0][2] - u[0][2]);
      edges.set(key, push(u.map((part, k) => part.map((x, c) => x + t * (v[k][c] - x)))));
    }
    return edges.get(key);
  };
  const list = [];
  const ix = p.getIndices().getArray();
  for (let i = 0; i < ix.length; i += 3) {
    const corners = [ix[i], ix[i + 1], ix[i + 2]];
    const front = corners.map((v) => old[0][v * 3 + 2] >= cut);
    const shape = [];
    for (const [j, v] of corners.entries()) {
      const next = (j + 1) % 3;
      if (front[j]) shape.push(whole(v));
      if (front[j] !== front[next]) shape.push(crossing(v, corners[next]));
    }
    for (let j = 2; j < shape.length; j++) list.push(shape[0], shape[j - 1], shape[j]);
  }
  const n = rows[0].length / 3;
  for (let i = 0; i < n; i++) rows[0][3 * i + 2] -= cut;
  const flipped = (a) => a.map((x, i) => (i % 3 === 2 ? -x : x));
  const both = [rows[0].concat(flipped(rows[0])), rows[1].concat(flipped(rows[1])), rows[2].concat(rows[2])];
  for (const [k, a] of from.entries()) a.setArray(Float32Array.from(both[k]));
  const back = list.map((_, i) => n + list[i + [0, 1, -1][i % 3]]);
  p.getIndices().setArray(Uint32Array.from(list.concat(back)));
}
