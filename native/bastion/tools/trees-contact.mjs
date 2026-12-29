// Weld texture seams for the watertight bark test, then trace opaque card contacts back to the rooted trunk.
import assert from 'node:assert/strict';
import * as T from 'three';

function facesOf(g) {
  const { position, uv } = g.attributes;
  const positions = Array.from({ length: position.count }, (_, i) => new T.Vector3().fromBufferAttribute(position, i));
  const tex = positions.map((_, i) => new T.Vector2().fromBufferAttribute(uv, i));
  const faces = [];
  for (let i = 0; i < g.index.count; i += 3) {
    const ids = Array.from(g.index.array.subarray(i, i + 3));
    const p = ids.map((id) => positions[id]);
    const tri = new T.Triangle(...p);
    assert.ok(tri.getArea() > 1e-9, 'collapsed triangle');
    faces.push({ tri, p, uv: ids.map((id) => tex[id]), box: new T.Box3().setFromPoints(p) });
  }
  return faces;
}

function union(owner, ids, face) {
  const shared = new Set(ids.map((id) => owner.get(id)).filter(Boolean));
  const group = shared.values().next().value ?? new Set();
  for (const other of shared) {
    if (other === group) continue;
    for (const item of other) {
      for (const key of item.ids) owner.set(key, group);
      group.add(item);
    }
  }
  face.ids = ids;
  group.add(face);
  for (const id of ids) owner.set(id, group);
}

function groupsOf(faces) {
  const owner = new Map();
  const edges = new Map();
  for (const face of faces) {
    const ids = face.p.map((v) =>
      v
        .toArray()
        .map((n) => Math.round(n * 1e5))
        .join(),
    );
    union(owner, ids, face);
    if (face.uv[0].y >= 0.5) continue;
    for (const [i, id] of ids.entries()) {
      const key = [id, ids[(i + 1) % 3]].sort().join('/');
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
  }
  for (const [key, count] of edges) assert.equal(count, 2, key);
  return Array.from(new Set(owner.values()), (g) => [...g]);
}

const ray = new T.Ray();
const hit = new T.Vector3();
const tex = new T.Vector2();
function opaque(face, atlas) {
  face.tri.getInterpolation(hit, ...face.uv, tex);
  const pixel = Math.floor(tex.y * 1024) * 1024 + Math.floor(tex.x * 1024);
  return atlas[pixel * 4 + 3] >= 102;
}

function crosses(a, b, atlas) {
  for (const [i, point] of a.p.entries()) {
    ray.origin.copy(point);
    ray.direction.subVectors(a.p[(i + 1) % 3], point);
    const length = ray.direction.length();
    ray.direction.normalize();
    if (!ray.intersectTriangle(...b.p, false, hit) || point.distanceTo(hit) > length + 1e-5) continue;
    if (opaque(a, atlas) && opaque(b, atlas)) return true;
  }
  return false;
}

function touch(a, b, atlas) {
  return a.some((x) => b.some((y) => x.box.intersectsBox(y.box) && (crosses(x, y, atlas) || crosses(y, x, atlas))));
}

export function connected(part, atlas) {
  const groups = groupsOf(facesOf(part.geometry));
  const root = groups.find((g) => g.some((f) => !f.box.min.y));
  const reached = new Set([root]);
  for (const a of reached) {
    for (const b of groups) if (!reached.has(b) && touch(a, b, atlas)) reached.add(b);
  }
  const floating = groups
    .filter((g) => !reached.has(g))
    .map((g) => {
      const centre = new T.Box3().setFromPoints(g.flatMap((f) => f.p)).getCenter(new T.Vector3());
      return centre
        .toArray()
        .map((v) => v.toFixed(2))
        .join();
    });
  assert.deepEqual([...new Set(floating)], [], 'detached foliage or bark');
}
