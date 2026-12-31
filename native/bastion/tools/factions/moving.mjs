// What moves on the buildings of the factions. Every vertex carries how far it goes along (`mask`): below 0 with the
// piece on the left, above 0 with the one on the right. client/colony/hall.gdshader turns them about their hinges.

/** The leaves of a gate: half the width of the opening, its middle, its height, the tab that hangs from its lintel
 * (half its width and its lower end), and where between front and back the leaf stands, at x = 0 and per metre. */
const GATES = {
  'sky-gate': { wide: 2.95, mid: 0, high: 5.46, tab: [0.56, 5.1], deep: [0.01, 0] },
  'arcane-gate': { wide: 3.2, mid: -0.06, high: 5.36, tab: [0.5, 5.24], deep: [-0.07, 0.024] },
};
/** The wings of the sky court's keep: the hub each one turns about, and the ground it hangs over, in x and z. */
const WINGS = [
  { side: -1, hub: [-1.17, 11.2], over: [-3.9, -1, -0.4, 1.8] },
  { side: 1, hub: [2.2, 11.05], over: [2, 5, -0.9, 1.2] },
];
/** The tower between them: its middle and how far its wall reaches. */
const TOWER = { x: 0.55, wall: 1.45 };
/** The roof they hang over, by the distance from the middle of the tower. */
const roof = (p) => 8.95 - 0.33 * Math.max(0, Math.hypot(p[0] - TOWER.x, p[2]) - 2.2);
/** Their lower edge has grown into it and stays there. This many metres above it a feather is free. */
const FREE = [0.12, 1.7];

const FIELDS = ['at', 'up', 'way', 'uv', 'ao', 'mask'];
const blend = (a, b, t) => (Array.isArray(a) ? a.map((v, k) => v + (b[k] - v) * t) : a + (b - a) * t);
const spot = (p) => p.map((v) => Math.round(v * 5000)).join();

function cutter(g) {
  const add = (row) => {
    for (const k of FIELDS) g[k].push(row[k]);
    return g.n++;
  };
  const rows = (i) => Object.fromEntries(FIELDS.map((k) => [k, g[k][i]]));
  const made = new Map();
  /** The corner that an edge gets where it meets the plane. */
  const crossing = (i, j, k, at) => {
    const [a, b] = i < j ? [i, j] : [j, i];
    const key = `${a},${b},${k},${at}`;
    if (!made.has(key)) {
      const t = (at - g.at[a][k]) / (g.at[b][k] - g.at[a][k]);
      const [u, v] = [rows(a), rows(b)];
      made.set(key, add(Object.fromEntries(FIELDS.map((f) => [f, blend(u[f], v[f], t)]))));
    }
    return made.get(key);
  };
  /** What of a triangle lies on one side of the plane. */
  const half = (tri, side, way, cross) => {
    const shape = tri.flatMap((i, j) => {
      const n = (j + 1) % 3;
      return [...(side[j] === -way ? [] : [i]), ...(side[j] * side[n] < 0 ? [cross(i, tri[n])] : [])];
    });
    return shape.slice(2).map((v, j) => [shape[0], shape[j + 1], v]);
  };
  const split = (tris, k, at) =>
    tris.flatMap((tri) => {
      const side = tri.map((i) => Math.sign(Math.round((g.at[i][k] - at) * 1e5)));
      if (!side.includes(1) || !side.includes(-1)) return [tri];
      return [1, -1].flatMap((way) => half(tri, side, way, (i, j) => crossing(i, j, k, at)));
    });
  return { add, rows, split };
}

/** The triangles of one level, cut along every edge of the opening and down its middle. */
function pieces(g, list, { wide, mid, high, tab }, split) {
  const planes = [
    [0, -wide],
    [0, wide],
    [1, high],
    [1, tab[1]],
    [0, mid - tab[0]],
    [0, mid + tab[0]],
    [0, mid],
  ];
  const tris = [];
  for (let i = 0; i < list.length; i += 3) {
    const tri = [list[i], list[i + 1], list[i + 2]];
    const x = tri.map((v) => g.at[v][0]);
    const near = Math.min(...x) < wide && Math.max(...x) > -wide && Math.min(...tri.map((v) => g.at[v][1])) < high;
    tris.push(...(near ? planes.reduce((all, [k, at]) => split(all, k, at), [tri]) : [tri]));
  }
  return tris;
}
/** Every edge of the surface where one piece meets another, as [triangle, corner, corner] of each side. */
function seams(g, tris, whose) {
  const edges = new Map();
  for (const [t, tri] of tris.entries())
    for (const [j, a] of tri.entries()) {
      const b = tri[(j + 1) % 3];
      const key = [spot(g.at[a]), spot(g.at[b])].sort().join('|');
      if (!edges.has(key)) edges.set(key, []);
      edges.get(key).push([t, a, b]);
    }
  return [...edges.values()].filter((at) => new Set(at.map(([t]) => whose[t])).size > 1).flat();
}
/** Cuts the leaves out of one level and closes every cut towards the middle of the wall. */
function leaves(g, list, gate) {
  const { wide, mid, high, tab, deep } = gate;
  const { add, rows, split } = cutter(g);
  const tris = pieces(g, list, gate, split);
  const middle = (tri, k) => (g.at[tri[0]][k] + g.at[tri[1]][k] + g.at[tri[2]][k]) / 3;
  const whose = tris.map((tri) => {
    const [x, y] = [middle(tri, 0), middle(tri, 1)];
    if (Math.abs(x) > wide || y > high || (y > tab[1] && Math.abs(x - mid) < tab[0])) return 0;
    return x < mid ? -1 : 1;
  });
  const cuts = seams(g, tris, whose);
  const copies = new Map();
  /** A corner of the leaf `m`. The frame keeps the corners that were there. */
  const own = (i, m) => {
    if (!m) return i;
    const key = `${i},${m}`;
    if (!copies.has(key)) copies.set(key, add({ ...rows(i), mask: m }));
    return copies.get(key);
  };
  const out = tris.map((tri, t) => tri.map((i) => own(i, whose[t])));
  let closed = 0;
  for (const [t, a, b] of cuts) {
    const [p, q] = [g.at[a], g.at[b]];
    const along = [q[0] - p[0], q[1] - p[1]];
    const long = Math.hypot(...along);
    if (long < 1e-5) continue;
    const inward = (middle(tris[t], 0) - p[0]) * along[1] - (middle(tris[t], 1) - p[1]) * along[0];
    const way = inward > 0 ? -1 : 1;
    const up = [(way * along[1]) / long, (-way * along[0]) / long, 0];
    const corner = (i) => ({ ...rows(i), up, way: [0, 0, 1, 1], mask: whose[t] });
    const deeper = (row) => ({ ...row, at: [row.at[0], row.at[1], deep[0] + deep[1] * row.at[0]], ao: row.ao * 0.7 });
    const [c, d, e, f] = [corner(a), corner(b), deeper(corner(b)), deeper(corner(a))].map(add);
    out.push([c, d, e], [c, e, f]);
    closed++;
  }
  return { list: Uint32Array.from(out.flat()), closed };
}

/** The way over the surface to the nearest vertex of each kind decides whose a vertex is: 0 the house, 1 a wing. */
function nearest(g, list, seed) {
  const first = new Map();
  const one = g.at.map((p, i) => {
    const key = spot(p);
    if (!first.has(key)) first.set(key, i);
    return first.get(key);
  });
  const next = g.at.map(() => []);
  for (let i = 0; i < list.length; i += 3)
    for (let j = 0; j < 3; j++) {
      const [a, b] = [one[list[i + j]], one[list[i + ((j + 1) % 3)]]];
      const long = Math.hypot(...g.at[a].map((v, k) => v - g.at[b][k]));
      next[a].push([b, long]);
      next[b].push([a, long]);
    }
  const far = g.at.map(() => Number.POSITIVE_INFINITY);
  const kind = g.at.map(() => 0);
  // Rings of 2 cm instead of a sorted queue.
  const rings = [[]];
  const reach = (i, d, k) => {
    if (d >= far[i]) return;
    far[i] = d;
    kind[i] = k;
    const ring = Math.floor(d / 0.02);
    while (rings.length <= ring) rings.push([]);
    rings[ring].push(i);
  };
  for (const [i, p] of g.at.entries()) {
    const k = one[i] === i ? seed(p) : undefined;
    if (k !== undefined) reach(i, 0, k);
  }
  for (let r = 0; r < rings.length; r++)
    for (let n = 0; n < rings[r].length; n++) {
      const i = rings[r][n];
      for (const [j, long] of next[i]) reach(j, far[i] + long, kind[i]);
    }
  return one.map((i) => kind[i]);
}
/** How far every vertex of a wing goes along. */
function wings(g, list) {
  const under = (p) =>
    WINGS.find(({ over: [a, b, c, d] }) => p[0] > a && p[0] < b && p[2] > c && p[2] < d && p[1] < 13.4);
  const kind = nearest(g, list, (p) => {
    if (Math.hypot(p[0] - TOWER.x, p[2]) < TOWER.wall || !under(p)) return 0;
    return p[1] > 9.7 ? 1 : undefined;
  });
  for (let i = 0; i < g.n; i++) {
    if (!kind[i]) continue;
    const { side, hub } = WINGS[g.at[i][0] < TOWER.x ? 0 : 1];
    const [dx, dy] = [(g.at[i][0] - hub[0]) * side, g.at[i][1] - hub[1]];
    // Its long feathers lead, the short ones under them follow less: it fans out instead of turning like a door.
    const lead = Math.min(1, Math.max(0, (Math.atan2(dx, -dy) - 0.05) / 0.75));
    const up = Math.min(1, Math.max(0, (g.at[i][1] - roof(g.at[i]) - FREE[0]) / (FREE[1] - FREE[0])));
    g.mask[i] = side * (0.45 + 0.55 * lead) * up * up * (3 - 2 * up);
  }
}

/** Gives `g` its moving pieces and returns both levels anew. */
export function moving(id, g, near, far) {
  if (id === 'sky-keep') wings(g, near);
  if (!GATES[id]) return [near, far];
  return [near, far].map((list) => {
    const cut = leaves(g, list, GATES[id]);
    console.log(id, list.length / 3, 'to', cut.list.length / 3, 'triangles,', cut.closed, 'edges closed');
    return cut.list;
  });
}
