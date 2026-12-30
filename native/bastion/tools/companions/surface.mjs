// The glTF splits a single point at UV and normal seams. Fit the skin on the connected surface, then
// return identical weights to both sides of a seam. The fox's nine coincident tail roots stay independent.
import * as T from 'three';
import { smooth } from './skeleton.mjs';

export function blend(p, names, weights, w) {
  for (let j = 0; j < p.w.length; j++) p.w[j] *= 1 - w;
  for (let i = 0; i < names.length; i++) p.w[names[i]] += w * weights[i];
}

function vertex(geometry, i, bones, stride) {
  const { position, skinIndex, skinWeight } = geometry.attributes;
  const x = position.getX(i);
  const y = position.getY(i);
  const z = position.getZ(i);
  const w = new Float32Array(stride);
  let brush = 0;
  for (let k = 0; k < 4; k++) {
    const j = skinIndex.getComponent(i, k);
    const value = skinWeight.getComponent(i, k);
    w[j] += value;
    if (value && /^Fan|^Arc|^Silk/.test(bones[j].name)) brush = Number(bones[j].name.slice(-1));
  }
  const key = [x, y, z].map((t) => Math.round(t * 100000)).join('/') + '/' + brush;
  return { key, x, y, z, w, links: new Map(), d: 0 };
}

export function cloth(part) {
  const {
    geometry: g,
    skeleton: { bones },
  } = part;
  const lookup = new Map();
  const ids = Object.fromEntries(bones.map((b, i) => [b.name, i]));
  const all = Array.from({ length: g.attributes.position.count }, (_, i) => {
    const p = vertex(g, i, bones, bones.length);
    if (!lookup.has(p.key)) lookup.set(p.key, p);
    return lookup.get(p.key);
  });
  const ix = g.index.array;
  for (let i = 0; i < ix.length; i++) {
    const a = all[ix[i]];
    const b = all[ix[i % 3 === 2 ? i - 2 : i + 1]];
    if (a === b || a.links.has(b)) continue;
    const length = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
    a.links.set(b, length);
    b.links.set(a, length);
  }
  return { all, ids, points: Array.from(lookup.values()) };
}

function seedPoint(points, seed, inside) {
  const [x, y, z] = seed;
  let best = Number.POSITIVE_INFINITY;
  let first;
  for (const p of points) {
    const length = (p.x - x) ** 2 + (p.y - y) ** 2 + (p.z - z) ** 2;
    if (inside(p) && length < best) {
      first = p;
      best = length;
    }
    p.d = Number.POSITIVE_INFINITY;
  }
  if (!first || best > 0.0036) throw Error('Missing limb near ' + seed);
  const order = [first];
  first.d = 0;
  for (let i = 0; i < order.length; i++) {
    const p = order[i];
    for (const q of p.links.keys())
      if (q.d !== 0 && inside(q)) {
        q.d = 0;
        order.push(q);
      }
  }
  return order;
}

// Grow from the hand or foot to the first cross-section where it meets the body. Measure along
// the skin from there, so a passing tail or the other thigh cannot pick up the joint.
export function reach(points, seed, inside, width, paint) {
  const order = seedPoint(points, seed, inside);
  for (let i = 0; i < order.length; i++) {
    const p = order[i];
    for (const [q, length] of p.links) {
      const d = p.d + length;
      if (d < width && d < q.d) {
        order.push(q);
        q.d = d;
      }
    }
  }
  for (const p of new Set(order)) paint(p, smooth(width, width * 0.05, p.d));
}

function average(p, stride) {
  const dst = p.next;
  dst.fill(0);
  for (const [q, k] of p.near) {
    for (let j = 0; j < stride; j++) dst[j] += q.w[j] * k;
  }
  const share = p.sum ? 0.73 : 0;
  const f = share / (p.sum || 1);
  for (let j = 0; j < stride; j++) dst[j] = dst[j] * f + (1 - share) * p.w[j];
}

// A few short diffusion steps remove hard weight jumps on either side of a rotating joint.
// Long edges of flat plates have little influence on neighbouring creases.
function diffuse(points, stride, count) {
  for (const p of points) {
    p.next = new Float32Array(stride);
    p.near = Array.from(p.links, ([q, d]) => [q, 1 / (0.001 + d)]);
    p.sum = p.near.reduce((sum, [, k]) => sum + k, 0);
  }
  for (let i = 0; i < count; i++) {
    for (const p of points) average(p, stride);
    for (const p of points) [p.next, p.w] = [p.w, p.next];
  }
}

function strongest(w) {
  const used = [];
  for (let j = 0; j < w.length; j++) {
    if (w[j] < 0.00001) continue;
    let i = used.length;
    while (i && w[used[i - 1]] < w[j]) i--;
    if (i < 4) {
      used.splice(i, 0, j);
      if (used.length > 4) used.pop();
    }
  }
  return used;
}

function soles(part, net) {
  // A soft ankle must not pull the planted sole below the stance plane.
  const paw = part.skeleton.bones.map((b) => b.name.endsWith('Paw'));
  for (const p of net.points) {
    const order = strongest(p.w);
    if (paw[order[0]] && p.y < 0.04) {
      const keep = smooth(0.018, 0.04, p.y);
      for (const j of order) if (j !== order[0]) p.w[j] *= keep;
    }
  }
}

export function finish(part, net, count) {
  const { skinIndex, skinWeight } = part.geometry.attributes;
  if (count) diffuse(net.points, part.skeleton.bones.length, count);
  soles(part, net);
  for (const [i, p] of net.all.entries()) {
    const order = strongest(p.w);
    const sum = order.reduce((s, k) => s + p.w[k], 0);
    if (!(sum > 0)) throw Error('Missing weight at ' + i);
    for (let j = 0; j < 4; j++) {
      skinIndex.setComponent(i, j, order[j] ?? 0);
      skinWeight.setComponent(i, j, j < order.length ? p.w[order[j]] / sum : 0);
    }
  }
}

export function trim(mesh, omit) {
  const ix = Array.from(mesh.index.array);
  const kept = [];
  for (let k = 0; k < ix.length; k += 3) {
    const face = ix.slice(k, k + 3);
    if (face.every(omit)) continue;
    kept.push(...face);
  }
  const src = Array.from(new Set(kept));
  const dst = new Map(src.map((id, i) => [id, i]));
  for (const [name, a] of Object.entries(mesh.attributes)) {
    const size = a.itemSize;
    const data = Float32Array.from({ length: size * src.length }, (_, i) =>
      a.getComponent(src[Math.floor(i / size)], i % size),
    );
    mesh.setAttribute(name, new T.BufferAttribute(data, size));
  }
  mesh.setIndex(kept.map((i) => dst.get(i)));
}
