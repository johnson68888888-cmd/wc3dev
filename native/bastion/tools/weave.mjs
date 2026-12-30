// Collapsing an edge across a seam keeps the right point on the skin but can select a UV
// from the wrong island. Look for the other copy at the identical point first. A face that
// crosses an entire lost island takes its paint from the nearest triangle on this part.
const corners = [0, 1, 2];
function islands(g) {
  const { position: p } = g.attributes;
  const copies = new Map();
  const at = [];
  const links = Array.from({ length: p.count }, (_, i) => i);
  function root(start) {
    let i = start;
    while (links[i] !== i) {
      links[i] = links[links[i]];
      i = links[i];
    }
    return i;
  }
  for (let i = 0; i < p.count; i++) {
    const key = `${p.getX(i)}/${p.getY(i)}/${p.getZ(i)}`;
    if (!copies.has(key)) copies.set(key, { ids: [], faces: [] });
    at[i] = copies.get(key);
    at[i].ids.push(i);
  }
  const ix = g.index.array;
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i];
    const b = ix[i + 1];
    const c = ix[i + 2];
    links[root(b)] = root(a);
    links[root(c)] = root(a);
    const face = [a, b, c];
    for (const v of face) at[v].faces.push(face);
  }
  return { at, chart: links.map((_, i) => root(i)) };
}

function edge(p, a, b) {
  const dx = p.getX(a) - p.getX(b);
  const dy = p.getY(a) - p.getY(b);
  const dz = p.itemSize === 3 ? p.getZ(a) - p.getZ(b) : 0;
  return dx * dx + dy * dy + dz * dz;
}
function intact(uv, a, b, c) {
  if (Math.max(edge(uv, a, b), edge(uv, a, c), edge(uv, b, c)) > 0.076) return false;
  const u = uv.getX(b) - uv.getX(a);
  const v = uv.getY(b) - uv.getY(a);
  return Math.abs(u * (uv.getY(c) - uv.getY(a)) - v * (uv.getX(c) - uv.getX(a))) > 2e-10;
}

function patch({ position: p, uv }, at, chart, face) {
  const [i, j, k] = face;
  if (chart[i] === chart[j] && chart[i] === chart[k] && intact(uv, i, j, k)) return face;
  for (const a of at[i].ids) {
    for (const b of at[j].ids.filter((v) => chart[v] === chart[a])) {
      for (const c of at[k].ids) if (chart[c] === chart[a] && intact(uv, a, b, c)) return [a, b, c];
    }
  }
  return nearest(p, uv, at, face);
}

function nearest(p, uv, at, face) {
  const [i, j, k] = face;
  let closest = Number.POSITIVE_INFINITY;
  let choice;
  for (const f of face.flatMap((v) => at[v].faces)) {
    if (!intact(uv, ...f)) continue;
    for (const n of corners) {
      const a = f[n];
      const b = f[(n + 1) % 3];
      const c = f[(n + 2) % 3];
      const cost = edge(p, i, a) + edge(p, j, b) + edge(p, k, c);
      if (cost < closest) {
        closest = cost;
        choice = [a, b, c];
      }
    }
  }
  if (!choice) return loose(p, uv, at, face);
  return choice;
}

// The source may also contain a disconnected fleck with a collapsed UV chart on every corner.
// Use its closest painted neighbour. Keep the actual positions and weights of the fleck.
function loose(p, uv, at, face) {
  let closest = Number.POSITIVE_INFINITY;
  let choice;
  for (let i = 0; i < at.length; i++) {
    const d = edge(p, i, face[0]);
    if (d >= closest) continue;
    const sample = at[i].faces.find((f) => intact(uv, ...f));
    if (sample) {
      const start = sample.findIndex((v) => at[v] === at[i]);
      choice = corners.map((k) => sample[(start + k) % 3]);
      closest = d;
    }
  }
  if (!choice) throw Error('Missing texture coordinates on the entire mesh');
  return choice;
}

// The two streams can now be indexed by the pair (animated position, paint).
export function charts(g, indices) {
  const { at, chart } = islands(g);
  const out = new Uint32Array(indices.length);
  for (let i = 0; i < indices.length; i += 3) {
    const face = [indices[i], indices[i + 1], indices[i + 2]];
    out.set(patch(g.attributes, at, chart, face), i);
  }
  return out;
}
