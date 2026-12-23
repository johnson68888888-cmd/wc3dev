// Cuts a one-piece mesh into moving parts along clean lines and closes what the cut opens. A mesh here is
// { position, normal, uv: number[] per vertex triple, index }.
const SIZE = { position: 3, normal: 3, uv: 2 };
const NAMES = Object.keys(SIZE);

class Piece {
  constructor(source) {
    this.source = source;
    this.position = [];
    this.normal = [];
    this.uv = [];
    this.index = [];
    this.slots = new Map();
  }
  put(v) {
    for (const s of NAMES) this[s].push(...v[s]);
    return this.position.length / 3 - 1;
  }
  /** A vertex of the source, once. */
  keep(i) {
    let slot = this.slots.get(i);
    if (slot === undefined) {
      slot = this.put(this.source.vertex(i));
      this.slots.set(i, slot);
    }
    return slot;
  }
  vertex(i) {
    return Object.fromEntries(NAMES.map((s) => [s, this[s].slice(i * SIZE[s], (i + 1) * SIZE[s])]));
  }
  /** A corner of a split triangle: a vertex of the source, or a point on the cut. */
  corner(c) {
    if (typeof c === 'number') return this.keep(c);
    let slot = this.slots.get(c.key);
    if (slot === undefined) {
      slot = this.put(c);
      this.slots.set(c.key, slot);
    }
    return slot;
  }
}
const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);

function ahead(p, a, b) {
  for (let k = 0; k < 3; k++) if (p[a * 3 + k] !== p[b * 3 + k]) return p[a * 3 + k] < p[b * 3 + k];
  return a < b;
}
/** One triangle walked round: its corners inside and outside the shape, and where its outline crosses the cut. */
function halve(tri, side, cross) {
  const [ins, outs, ends] = [[], [], []];
  tri.forEach((a, k) => {
    const b = tri[(k + 1) % 3];
    const within = side[a] < 0;
    (within ? ins : outs).push(a);
    if (within === side[b] < 0) return;
    const c = cross(a, b);
    ins.push(c);
    outs.push(c);
    // along the inside's outline the cut runs from where it leaves to where it comes back
    ends[within ? 0 : 1] = c;
  });
  return { ins, outs, ends };
}
function fan(piece, corners) {
  for (let k = 2; k < corners.length; k++)
    piece.index.push(...[corners[0], corners[k - 1], corners[k]].map((c) => piece.corner(c)));
}
/** The triangles of `mesh` inside the shape `f` (negative) and outside it, with the edges of the cut. */
function split(mesh, f) {
  const [inside, outside, rim] = [new Piece(mesh), new Piece(mesh), []];
  const side = [];
  for (let i = 0; i < mesh.position.length / 3; i++) side.push(f(mesh.position.slice(i * 3, i * 3 + 3)));
  const cross = (a, b) => {
    // walked the same way on both sides of a texture seam, so that both find the same point
    const [p, q] = ahead(mesh.position, a, b) ? [a, b] : [b, a];
    const [v, w] = [mesh.vertex(p), mesh.vertex(q)];
    const t = side[p] / (side[p] - side[q]);
    return { key: `${p}:${q}`, ...Object.fromEntries(NAMES.map((s) => [s, mix(v[s], w[s], t)])) };
  };
  for (let i = 0; i < mesh.index.length; i += 3) {
    const { ins, outs, ends } = halve(mesh.index.slice(i, i + 3), side, cross);
    fan(inside, ins);
    fan(outside, outs);
    if (ends.length === 2) rim.push([ends[0].position, ends[1].position]);
  }
  return { inside, outside, rim };
}
const spot = (p) => p.map((x) => Math.round(x * 2e4)).join();

/** The edges of a cut sorted into the separate openings they surround. */
function openings(rim) {
  const root = new Map();
  const find = (k) => {
    let r = k;
    while (root.get(r) !== r) r = root.get(r);
    return r;
  };
  for (const [a, b] of rim) {
    for (const k of [spot(a), spot(b)]) if (!root.has(k)) root.set(k, k);
    root.set(find(spot(a)), find(spot(b)));
  }
  const out = new Map();
  for (const edge of rim) {
    const k = find(spot(edge[0]));
    if (!out.has(k)) out.set(k, []);
    out.get(k).push(edge);
  }
  return [...out.values()];
}
const sub = (a, b) => a.map((x, i) => x - b[i]);
const crossed = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const middle = (edges) => [0, 1, 2].map((k) => edges.reduce((s, [p]) => s + p[k], 0) / edges.length);

/** Closes one opening. `flip`: seen from the other side. `sink`: a chamber that deep instead of a flat lid. */
function lid(piece, edges, uv, flip, sink) {
  const mid = middle(edges);
  let n = [0, 0, 0];
  for (const [a, b] of edges) n = n.map((x, k) => x + crossed(sub(a, mid), sub(b, mid))[k]);
  const size = Math.hypot(...n) || 1;
  n = n.map((x) => (x / size) * (flip ? 1 : -1));
  const seats = new Map();
  const seat = (p) => {
    const k = spot(p);
    if (!seats.has(k)) seats.set(k, piece.put({ position: p, normal: n, uv }));
    return seats.get(k);
  };
  const face = (a, b, c) => piece.index.push(...(flip ? [a, b, c] : [a, c, b]).map(seat));
  const inward = (p, narrow) => p.map((x, k) => x + (mid[k] - x) * narrow - n[k] * sink);
  const heart = inward(mid, 0);
  for (const [a, b] of edges) {
    if (!sink) {
      face(heart, a, b);
      continue;
    }
    const [c, d] = [inward(a, 0.12), inward(b, 0.12)];
    face(a, b, d);
    face(a, d, c);
    face(heart, c, d);
  }
}
/** Closes the round cut of a ring in its frame: every edge runs along the drum to its middle at `to` on `axis`. */
function hoop(piece, edges, uv, flip, { axis, to }) {
  const seat = (p) => piece.put({ position: p, normal: [0, 1, 0], uv });
  const inner = (p) => p.map((x, k) => (k === axis ? to : x));
  for (const [a, b] of edges) {
    const [i, j, k, l] = [a, b, inner(b), inner(a)].map(seat);
    piece.index.push(...(flip ? [i, j, k, i, k, l] : [i, k, j, i, l, k]));
  }
}
const mesh3 = (m) => ({
  ...m,
  vertex(i) {
    return Object.fromEntries(NAMES.map((s) => [s, Array.from(this[s].slice(i * SIZE[s], (i + 1) * SIZE[s]))]));
  },
});

/** Cuts `parts` out of `mesh` in order. Returns the rest as `body` and every part about its own pivot. `dark`: the
 *  texture coordinates of plain dark metal, which closes the cuts. */
export function cutParts(mesh, parts, dark) {
  let rest = mesh3(mesh);
  const out = [];
  for (const { name, parent = 'body', at, shape, hollow = 0, drum } of parts) {
    const { inside, outside, rim } = split(rest, shape);
    if (!inside.index.length) throw Error(`${name} cuts nothing`);
    if (drum) {
      hoop(inside, rim, dark, false, drum);
      hoop(outside, rim, dark, true, drum);
    } else
      for (const edges of openings(rim)) {
        if (edges.length < 4) continue;
        lid(inside, edges, dark, false, 0);
        lid(outside, edges, dark, true, hollow);
      }
    out.push({ name, parent, at, mesh: inside });
    rest = outside;
  }
  return [{ name: 'body', parent: '', at: [0, 0, 0], mesh: rest }, ...out];
}
