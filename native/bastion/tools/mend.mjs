// Some model files hold small triangles whose corners lie in different islands of the picture. They show as slivers of
// a foreign colour. Each such triangle gets corners of its own that take the colour of a sound neighbour.
import * as T from 'three';

/** How many times longer in the picture than usual, for its size on the body, an edge of a torn triangle is. */
const TORN = 4;
const CORNERS = [0, 1, 2];
function apart(attr, i, j) {
  return Math.hypot(...CORNERS.slice(0, attr.itemSize).map((k) => attr.getComponent(i, k) - attr.getComponent(j, k)));
}
/** For every triangle, whether it is torn. */
function tears({ position, uv }, ix) {
  const longest = (attr, i) => Math.max(...CORNERS.map((k) => apart(attr, ix[i + k], ix[i + ((k + 1) % 3)])));
  const stretch = [];
  for (let i = 0; i < ix.length; i += 3) {
    const dist = longest(uv, i);
    const [a, b, c] = CORNERS.map((j) => new T.Vector2().fromBufferAttribute(uv, ix[i + j]));
    const flat = Math.abs(b.sub(a).cross(c.sub(a))) < 2e-10;
    stretch.push(dist > 0.28 || flat ? Number.POSITIVE_INFINITY : dist / (longest(position, i) || 1));
  }
  const usual = stretch.toSorted((p, q) => p - q)[stretch.length >> 1];
  return stretch.map((s) => !Number.isFinite(s) || s > usual * TORN);
}
const place = ({ position }, v) => `${position.getX(v)},${position.getY(v)},${position.getZ(v)}`;
// Gather intact charts at each end of a seam. Keep real extents in both directions: a single colour
// for all three corners destroys the normal map and pulls a flat streak across the moving skin.
function neighbours(all, ix, torn) {
  const sound = new Map();
  const { uv } = all;
  for (let i = 0; i < ix.length; i += 3) {
    if (torn[i / 3]) continue;
    const face = CORNERS.map((c) => ix[i + c]);
    const [a, b, c] = face.map((j) => new T.Vector2().fromBufferAttribute(uv, j));
    const area = Math.abs(b.sub(a).cross(c.sub(a)));
    if (area < 1e-8) continue;
    const keys = face.map((v) => place(all, v));
    const span = Math.max(...CORNERS.map((k) => apart(all.position, face[k], face[(k + 1) % 3])));
    const chart = { area, keys, face, span };
    for (const k of keys) {
      if (!sound.has(k)) sound.set(k, []);
      sound.get(k).push(chart);
    }
  }
  return sound;
}

// Prefer an intact triangle sharing the whole edge, then the closest chart of comparable size.
// Fold the patch inside its donor to avoid sampling past a chart boundary.
function borrow(all, sound, face) {
  const keys = face.map((v) => place(all, v));
  const span = Math.max(...CORNERS.map((k) => apart(all.position, face[k], face[(k + 1) % 3])));
  let best;
  let score = 0;
  for (const key of keys) {
    for (const chart of sound.get(key) ?? []) {
      const hits = keys.filter((k) => chart.keys.includes(k)).length;
      const fit = Math.min(span, chart.span) / Math.max(span, chart.span, 1e-8);
      const rank = hits * 3 + fit + Math.min(1, chart.area * 1e5);
      if (rank > score) {
        score = rank;
        best = chart;
      }
    }
  }
  if (!best) return;
  const order = keys.map((k) => best.keys.indexOf(k));
  const free = CORNERS.filter((c) => !order.includes(c));
  return order.map((c) => {
    const v = best.face[c < 0 ? free.shift() : c];
    return [all.uv.getX(v), all.uv.getY(v)];
  });
}
/** An attribute with copies of the vertices `added` behind its own. */
export function longer(attr, name, added) {
  const size = attr.itemSize;
  const Kind = name === 'skinIndex' ? Uint16Array : Float32Array;
  const all = new Kind((attr.count + added.length) * size);
  for (let i = 0; i < all.length; i++) {
    const v = Math.floor(i / size);
    all[i] = attr.getComponent(v < attr.count ? v : added[v - attr.count], i % size);
  }
  return new T.BufferAttribute(all, size);
}
/** Mends a part in place and says how many triangles were torn. */
export function mend(part) {
  if (part.geometry.userData.restored) return 0;
  const all = part.geometry.attributes;
  const ix = Uint32Array.from(part.geometry.index.array);
  const torn = tears(all, ix);
  const sound = neighbours(all, ix, torn);
  const added = [];
  const paint = [];
  for (let i = 0; i < ix.length; i += 3) {
    const near =
      torn[i / 3] &&
      borrow(
        all,
        sound,
        CORNERS.map((c) => ix[i + c]),
      );
    if (!near) continue;
    for (const c of CORNERS) {
      added.push(ix[i + c]);
      paint.push(...near[c]);
      ix[i + c] = all.position.count + added.length - 1;
    }
  }
  if (!added.length) return 0;
  const made = new T.BufferGeometry();
  for (const [name, attr] of Object.entries(all)) made.setAttribute(name, longer(attr, name, added));
  made.attributes.uv.array.set(paint, all.uv.count * 2);
  made.setIndex(new T.BufferAttribute(ix, 1));
  part.geometry = made;
  return added.length / 3;
}
/** The same for the body of a model, with a word about it in the log. */
export function mended(id, m) {
  const torn = mend(m.parts[0]);
  if (torn) console.log(id, 'mended', torn);
}
