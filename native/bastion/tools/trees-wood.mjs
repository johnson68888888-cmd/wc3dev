// Fit bark rings to the Tripo trunk and forks, keeping every branch capped even inside its foliage.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fine, rough } from '../../../experiments/godot-siege/baker.mjs';
import { load } from './trees-pixels.mjs';

const sides = [12, 12, 5];
const limbs = [4, 4, 3];
const width = 1024;
const depth = 512;
const barkHeight = 2.05;
const axis = new T.Vector3(0, 1, 0);

function ringPath(path, count, stem, sample) {
  const positions = [];
  const index = [];
  const uv = [];
  const last = path.length - 1;
  const points = path.map(([x, y, z]) => new T.Vector3(x, y, z));
  let tangent = new T.Vector3(1, 0, 0);
  for (const [i, centre] of points.entries()) {
    const dir = points[Math.min(i + 1, last)]
      .clone()
      .sub(points[Math.max(i - 1, 0)])
      .normalize();
    const along = stem ? axis : dir;
    const bitangent = tangent.clone().cross(along).normalize();
    tangent = along.clone().cross(bitangent).normalize();
    for (let j = 0; j <= count; j++) {
      const angle = ((j % count) * 2 * Math.PI) / count;
      const radial = tangent.clone().multiplyScalar(Math.cos(angle)).addScaledVector(bitangent, Math.sin(angle));
      const radius = path[i][3];
      const r = sample(centre, radial, radius, stem, angle);
      const vertex = centre.clone().addScaledVector(radial, r);
      positions.push(...vertex.toArray());
      const u = stem ? j / count : 0.02 + (j / count) * 0.36;
      const alongBark = centre.y / barkHeight;
      const v = stem ? 1 - Math.abs(1 - (alongBark % 2)) : 0.21 + (0.71 * i) / last;
      uv.push((u * (width - 16) + 8) / width, (v * (depth - 16) + 8) / width);
      if (!j || !i) continue;
      const d = i * (count + 1) + j;
      const a = d - count - 2;
      index.push(a, d - 1, a + 1, a + 1, d - 1, d);
    }
  }
  const end = (count + 1) * last;
  closeEnds(points, count, end, positions, index, uv, stem);
  const g = new T.BufferGeometry().setIndex(index);
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

function closeEnds(points, count, end, positions, index, uv, stem) {
  for (let j = 1; j < count - 1; j++) {
    if (!stem) index.push(0, j, j + 1);
    index.push(end, end + j + 1, end + j);
  }
  if (!stem) return;
  const base = positions.length / 3;
  positions.push(...points[0].toArray());
  uv.push(0.5, 0.01);
  for (let i = 0; i < count; i++) index.push(base, i, i + 1);
}

function surface(part, index) {
  const { position, uv } = part.geometry.attributes;
  const point = (i) => new T.Vector3().fromBufferAttribute(position, i);
  const coord = (i) => new T.Vector2().fromBufferAttribute(uv, i);
  const rows = Array.from({ length: depth }, () => []);
  for (let i = 0; i < index.length; i += 3) {
    const ids = [index[i], index[i + 1], index[i + 2]];
    const tri = new T.Triangle(...ids.map(point));
    const y = [tri.a.y, tri.b.y, tri.c.y];
    const lo = Math.max(0, Math.floor((Math.min(...y) * depth) / 6));
    const hi = Math.min(depth - 1, Math.floor((Math.max(...y) * depth) / 6));
    const face = { tri, uv: ids.map(coord) };
    for (let j = lo; j <= hi; j++) rows[j].push(face);
  }
  return (h) => rows[Math.floor((h * depth) / 6)] ?? [];
}

const hit = new T.Vector3();
const ray = new T.Ray();
const coord = new T.Vector2();
function cast(faces, centre, dir, radius, tolerance) {
  ray.set(centre, dir);
  let best = radius * tolerance;
  let distance = radius;
  coord.set(-1, -1);
  for (const { tri, uv } of faces) {
    if (!ray.intersectTriangle(tri.a, tri.b, tri.c, false, hit)) continue;
    const d = centre.distanceTo(hit);
    if (Math.abs(d - radius) >= best) continue;
    distance = d;
    best = Math.abs(d - radius);
    tri.getInterpolation(hit, ...uv, coord);
  }
  return distance;
}

function section(stem, y) {
  let i = 1;
  while (i < stem.length - 1 && stem[i][1] < y) i++;
  const [a, b] = [stem[i - 1], stem[i]];
  return a.map((v, k) => T.MathUtils.lerp(v, b[k], (y - a[1]) / (b[1] - a[1])));
}

function bark(stem, atlas, rows, paint) {
  const dir = new T.Vector3();
  for (let j = 0; j < depth; j++) {
    const h = barkHeight * Math.min(1, Math.max(0.025, (j - 8) / (depth - 16)));
    const [x, y, z, r] = section(stem, h);
    const centre = new T.Vector3(x, y, z);
    const nearby = rows(y).filter(({ tri }) => {
      const { a, b, c } = tri;
      if (y < Math.min(a.y, b.y, c.y) || y > Math.max(a.y, b.y, c.y)) return false;
      return Math.min(a.distanceTo(centre), b.distanceTo(centre), c.distanceTo(centre)) < r * 2.1;
    });
    for (let i = 0; i < width; i++) {
      const a = ((i - 8) * 2 * Math.PI) / (width - 16);
      dir.set(Math.cos(a), 0, Math.sin(a));
      cast(nearby, centre, dir, r, 1.1);
      const source = (Math.floor(coord.y * 2048) * 2048 + Math.floor(coord.x * 2048)) * 4;
      const p = (i + j * width) * 4;
      if (coord.x < 0) {
        const from = j ? p - width * 4 : Math.max(0, p - 4);
        atlas.copy(atlas, p, from, from + 4);
      } else paint.copy(atlas, p, source, source + 4);
      atlas[p + 3] = 255;
    }
  }
}

// Preserve the fine grooves and knot lost when the original UV atlas fits the entire tree into 2K.
function relief(folder, guide, atlas) {
  const detail = 3;
  const side = guide.photoSize * detail;
  const photo = load(`${folder}reference.jpeg`, side);
  const [x, y, span, high] = guide.bark;
  for (let j = 0; j < depth; j++) {
    const v = 1 - (j - 8) / (depth - 16);
    const row = Math.round((y + (v - 0.5) * high) * detail);
    for (let i = 0; i < width; i++) {
      const turn = ((i - 8) / (width - 16)) * 2 * Math.PI;
      const col = Math.round((x - 0.5 * span * Math.cos(turn * 3)) * detail);
      const q = (row * side + col) * 4;
      const p = (j * width + i) * 4;
      for (let c = 0; c < 3; c++) {
        atlas[p + c] = Math.round(0.52 * atlas[p + c] + 0.48 * photo[q + c]);
      }
    }
  }
}

function palette(part, paint, [red, green, blue, minimum]) {
  const { uv } = part.geometry.attributes;
  const colour = new T.Vector3();
  let n = 0;
  for (const i of rough(part, 6000)) {
    const p = (Math.floor(uv.getY(i) * 2048) * 2048 + Math.floor(uv.getX(i) * 2048)) * 4;
    if (red * paint[p] + green * paint[p + 1] + blue * paint[p + 2] <= minimum) continue;
    colour.x += paint[p];
    colour.y += paint[p + 1];
    colour.z += paint[p + 2];
    n++;
  }
  if (!n) throw Error('No foliage samples');
  return colour.multiplyScalar(1.02 / n).toArray();
}

// Each birch fork carries two separate sprays. Taper both ends around the bend so even the far
// crown keeps all its supports with six triangles per fork. Split the bark seam at the ring.
function fork(path, clumps, stem) {
  const point = (p) => new T.Vector3().fromArray(p);
  const seat = ([x, , z]) => {
    const leaf = clumps.find((p) => p[0] === x && p[2] === z);
    if (!leaf) throw Error('Missing birch spray on ' + [x, z]);
    return point(leaf);
  };
  const elbow = seat(path.at(-2));
  const tip = seat(path.at(-1));
  // The reduced trunk skips bends present at full detail. Base the fork on that shorter centreline.
  const high = stem.findIndex((p) => p[1] > path[0][1]);
  const low = stem[high - 1];
  const t = (path[0][1] - low[1]) / (stem[high][1] - low[1]);
  const root = point(low).lerp(point(stem[high]), t).lerp(elbow, 0.01);
  const axis = elbow.clone().sub(root).normalize().add(tip.clone().sub(elbow).normalize()).normalize();
  const radial = axis
    .clone()
    .cross(new T.Vector3(0, 0, 1))
    .setLength(path.at(-2)[3]);
  const vertices = [];
  const uv = [];
  const indices = [];
  for (let j = 0; j < 4; j++) {
    const r = radial.clone().applyAxisAngle(axis, (-(j % 3) * Math.PI * 2) / 3);
    vertices.push(...elbow.clone().add(r).toArray());
    uv.push(0.028 + 0.118 * j, 0.375);
  }
  for (let j = 0; j < 3; j++) {
    const middle = 0.028 + 0.118 * (j + 0.5);
    vertices.push(...root.toArray(), ...tip.toArray());
    uv.push(middle, 0.11, middle, 0.456);
    const start = 4 + 2 * j;
    indices.push(start, j, j + 1, j, start + 1, j + 1);
  }
  const mesh = new T.BufferGeometry().setIndex(indices);
  mesh.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  mesh.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  mesh.computeVertexNormals();
  return mesh;
}

export function wood(part, folder, guide, atlas, kind) {
  const { geometry } = part;
  geometry.applyMatrix4(part.matrixWorld).rotateY(-Math.PI / 2);
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  const centre = box.getCenter(new T.Vector3());
  const factor = kind.height / (box.max.y - box.min.y);
  geometry.translate(-centre.x, -box.min.y, -centre.z).scale(factor, factor, factor);
  const paint = load(`${folder}baseColor.jpg`, 2048);
  const rows = surface(part, fine(part, 90000));
  bark(guide.stem, atlas, rows, paint);
  relief(folder, guide, atlas);
  const sample = (c, normal, r, stem, angle) => {
    if (stem && c.y <= 0.31) {
      const i = Math.round((angle * guide.flare.length) / (2 * Math.PI)) % guide.flare.length;
      const root = ((guide.flare[i] * r) / guide.stem[0][3]) * 0.91;
      return T.MathUtils.lerp(root, r * 0.88, c.y * 1.3);
    }
    const origin = c.clone();
    origin.y = Math.max(0.07, c.y);
    return cast(rows(origin.y), origin, normal, r, stem ? 0.32 : 0.22);
  };
  const branch = (path, stem, lod) => {
    if (lod === 2 && kind.name === 'birch') return fork(path, guide.clumps, stem);
    const mid = path[Math.floor(path.length / 2)];
    const simplified = lod === 1 ? [path[0], mid, path.at(-1)] : [path[0], path.at(-1)];
    return ringPath(lod ? simplified : path, limbs[lod], false, sample);
  };
  const trunks = guide.stations.map((indices, lod) => {
    const stem = indices.map((i) => guide.stem[i]);
    const pieces = [ringPath(stem, sides[lod], true, sample)];
    for (const [i, path] of guide.limbs.entries()) {
      if (lod === 2 && !guide.remote.includes(i)) continue;
      pieces.push(branch(path, stem, lod));
    }
    return mergeGeometries(pieces);
  });
  return { trunks, colour: palette(part, paint, kind.foliage) };
}
