// When machines were cut into moving pieces, all the faces closing each cut were given one dark
// texel. Keep the cut and the pivot. Give the exposed metal its own UVs and normals, including the
// sides of rotating drums. The original vertex numbers remain valid in both index lists.
import * as T from 'three';
import { expanded, tangentFrame } from './surfaces.mjs';

const axes = [0, 1, 2];
const vec = () => new T.Vector3();
function patch(uv, ix) {
  const same = (a, b) => uv.getX(a) === uv.getX(b) && uv.getY(a) === uv.getY(b);
  const counts = new Map();
  const key = (i) => uv.getX(i) + ',' + uv.getY(i);
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i];
    if (!same(a, ix[i + 1]) || !same(a, ix[i + 2])) continue;
    const at = key(a);
    counts.set(at, (counts.get(at) ?? 0) + 1);
  }
  // Even the smallest socket has dozens of faces. Quantisation can also flatten a single tiny chip.
  return Array.from({ length: uv.count }, (_, i) => (counts.get(key(i)) ?? 0) >= 12);
}

function chart(vertices, selected) {
  const bounds = new T.Box3();
  const p = vec();
  for (let i = 0; i < vertices.count; i++) if (selected[i]) bounds.expandByPoint(p.fromBufferAttribute(vertices, i));
  const centre = bounds.getCenter(vec());
  const span = bounds.getSize(vec());
  return (index, axis) => {
    const u = (axis + 1) % 3;
    const v = (axis + 2) % 3;
    p.fromBufferAttribute(vertices, index).sub(centre);
    const scale = 0.85 / Math.max(span.getComponent(u), span.getComponent(v), 0.0001);
    return [(8.5 + p.getComponent(u) * scale) / 9, 0.5 + (p.getComponent(v) * scale) / 8];
  };
}

// The uncut skin occupies eight ninths. On a corner each dominant plane gets a separate vertex,
// including where a recessed wall meets the plate at a right angle.
function update(g, source, up, tex, near) {
  const { position, normal } = g.attributes;
  const a = vec();
  const points = [...position.array];
  for (const i of source) points.push(position.getX(i), position.getY(i), position.getZ(i));
  for (let i = normal.count; i < up.length / 3; i++)
    a.fromArray(up, i * 3)
      .normalize()
      .toArray(up, i * 3);
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(up, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(tex, 2));
  g.setIndex(new T.BufferAttribute(near, 1));
  g.deleteAttribute('tangent');
  tangentFrame(g);
}
export function unfold(part, distant) {
  const g = expanded(part.geometry);
  const { position, normal, uv } = g.attributes;
  const full = Uint32Array.from(g.index.array);
  const selected = patch(uv, full);
  for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) * 8) / 9);
  if (!selected.some(Boolean)) return { full, low: distant };
  const project = chart(position, selected);
  const faces = new Map();
  const source = [];
  const tex = [...uv.array];
  const up = [...normal.array];
  function slot(i, axis, n) {
    const key = i * 6 + axis * 2 + Number(n.getComponent(axis) < 0);
    let j = faces.get(key);
    if (j === undefined) {
      j = position.count + source.length;
      faces.set(key, j);
      source.push(i);
      tex.push(...project(i, axis));
      up.push(0, 0, 0);
    }
    for (const c of axes) up[j * 3 + c] += n.getComponent(c);
    return j;
  }
  const a = vec();
  const b = vec();
  const c = vec();
  function wrap(ix) {
    const out = Uint32Array.from(ix);
    for (let i = 0; i < ix.length; i += 3) {
      if (!selected[ix[i]] || !selected[ix[i + 1]] || !selected[ix[i + 2]]) continue;
      a.fromBufferAttribute(position, ix[i]);
      b.fromBufferAttribute(position, ix[i + 1]).sub(a);
      c.fromBufferAttribute(position, ix[i + 2]).sub(a);
      const n = b.cross(c);
      if (n.lengthSq() === 0) continue;
      const dominant = Math.max(Math.abs(n.x), Math.abs(n.y), Math.abs(n.z));
      const axis = axes.find((k) => Math.abs(n.getComponent(k)) === dominant);
      for (const k of axes) out[i + k] = slot(ix[i + k], axis, n);
    }
    return out;
  }
  const near = wrap(full);
  const low = distant ? wrap(distant) : undefined;
  update(g, source, up, tex, near);
  return { full: near, low };
}
