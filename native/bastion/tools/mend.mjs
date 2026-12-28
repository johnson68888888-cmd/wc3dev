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
  for (let i = 0; i < ix.length; i += 3) stretch.push(longest(uv, i) / (longest(position, i) || 1));
  const usual = stretch.toSorted((p, q) => p - q)[stretch.length >> 1];
  return stretch.map((s) => s > usual * TORN);
}
const place = ({ position }, v) => `${position.getX(v)},${position.getY(v)},${position.getZ(v)}`;
/** The middle of a sound triangle at each place in the picture: the split corners of a seam share theirs. */
function neighbours(all, ix, torn) {
  const sound = new Map();
  for (let i = 0; i < ix.length; i += 3) {
    if (torn[i / 3]) continue;
    const middle = [0, 1].map((k) => CORNERS.reduce((sum, c) => sum + all.uv.getComponent(ix[i + c], k) / 3, 0));
    for (const c of CORNERS) {
      const at = place(all, ix[i + c]);
      if (!sound.has(at)) sound.set(at, middle);
    }
  }
  return sound;
}
/** An attribute with copies of the vertices `added` behind its own. */
function longer(attr, name, added) {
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
  const all = part.geometry.attributes;
  const ix = Uint32Array.from(part.geometry.index.array);
  const torn = tears(all, ix);
  const sound = neighbours(all, ix, torn);
  const added = [];
  const paint = [];
  for (let i = 0; i < ix.length; i += 3) {
    const near = torn[i / 3] && CORNERS.map((c) => sound.get(place(all, ix[i + c]))).find(Boolean);
    if (!near) continue;
    for (const c of CORNERS) {
      added.push(ix[i + c]);
      paint.push(...near);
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
