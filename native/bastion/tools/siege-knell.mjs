// Cut the painted bell along shared edges. The existing toll scatters each piece about its own area-weighted centre.
import { writeFileSync } from 'node:fs';
import * as T from 'three';
import { emit } from '../../../experiments/godot-siege/baker.mjs';
import { reduce } from './siege-forms.mjs';

const count = 46;
const point = (attribute, i) => new T.Vector3().fromBufferAttribute(attribute, i);

function owners(centres) {
  const seeds = [centres[0]];
  const nearest = new Float64Array(centres.length).fill(Number.POSITIVE_INFINITY);
  const ids = new Uint16Array(centres.length);
  // Farthest-point sampling spreads the cuts across the crown as well as the flared lip.
  for (let s = 0; s < count; s++) {
    let far = 0;
    for (const [i, v] of centres.entries()) {
      const d = v.distanceToSquared(seeds[s]);
      if (d < nearest[i]) {
        nearest[i] = d;
        ids[i] = s;
      }
      if (nearest[i] > nearest[far]) far = i;
    }
    seeds.push(centres[far]);
  }
  return ids;
}

function split(mesh) {
  const { position } = mesh.attributes;
  const indices = reduce(mesh, 13500, mesh.index.array, 0.8);
  const weld = new Map();
  const vertex = (i) => {
    const key = point(position, i).toArray().join();
    if (!weld.has(key)) weld.set(key, weld.size);
    return weld.get(key);
  };
  const faces = [];
  for (let i = 0; i < indices.length; i += 3) {
    const tri = Array.from(indices.subarray(i, i + 3));
    const t = new T.Triangle(...tri.map((j) => point(position, j)));
    faces.push({ tri, ids: tri.map(vertex), c: t.getMidpoint(new T.Vector3()), area: t.getArea() });
  }
  const owner = owners(faces.map((f) => f.c));
  const slices = Array.from({ length: count }, () => ({ centre: new T.Vector3(), area: 0 }));
  const borders = new Map();
  for (const [i, f] of faces.entries()) {
    const group = slices[owner[i]];
    group.centre.addScaledVector(f.c, f.area);
    group.area += f.area;
    f.owner = owner[i];
    f.edges = f.ids.map((a, j) => {
      const b = f.ids[(j + 1) % 3];
      const key = Math.min(a, b) * weld.size + Math.max(a, b);
      if (!borders.has(key)) borders.set(key, new Set());
      borders.get(key).add(f.owner);
      return borders.get(key);
    });
  }
  for (const g of slices) {
    if (g.area === 0) throw Error('Empty bell shard');
    g.centre.divideScalar(g.area);
  }
  return { slices, faces };
}

function fractures(put, position, normal, tri, edges, owner) {
  // Narrow fracture faces run from the painted surface into the bronze.
  for (let j = 0; j < 3; j++) {
    if (edges[j].size === 1) continue;
    const a = tri[j];
    const b = tri[(j + 1) % 3];
    const v = point(position, a);
    const w = point(position, b);
    const into = point(normal, a).add(point(normal, b)).normalize().multiplyScalar(-0.018);
    const up = new T.Vector3().subVectors(w, v).cross(into).normalize();
    const corners = [v, w, w.clone().add(into), v.clone().add(into)];
    for (const k of [0, 1, 2, 0, 2, 3]) put(corners[k], up, k === 1 || k === 2 ? b : a, owner, [1, 1, 1, 0]);
  }
}

export function knell(mesh, dst) {
  const { position, normal, uv } = mesh.attributes;
  const { slices, faces } = split(mesh);
  const p = [];
  const n = [];
  const st = [];
  const colour = [];
  const pivot = [];
  const put = (v, up, i, id, edge) => {
    p.push(v.x, v.y, v.z);
    n.push(up.x, up.y, up.z);
    st.push(uv.getX(i), uv.getY(i));
    colour.push(...edge);
    pivot.push(...slices[id].centre.toArray(), id);
  };
  for (const { tri, edges, owner } of faces) {
    for (const [j, i] of tri.entries()) {
      const gaps = edges.map((edge, side) => Number(edge.size === 1 || j === (side + 2) % 3));
      put(point(position, i), point(normal, i), i, owner, [...gaps, 1]);
    }
    fractures(put, position, normal, tri, edges, owner);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(st, 2));
  g.setIndex(
    new T.BufferAttribute(
      Uint32Array.from({ length: p.length / 3 }, (_, i) => i),
      1,
    ),
  );
  emit('siege-knell', new T.Mesh(g), null, 0);
  const data = [pivot, colour].map((array) => Buffer.from(new Float32Array(array).buffer));
  writeFileSync(`${dst}siege-knell.cuts`, Buffer.concat(data));
}
