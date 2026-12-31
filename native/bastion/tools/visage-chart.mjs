// Lays the head of a queen out flat: her face as one big sheet seen from the front, everything else in charts about it.
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const lib = path.resolve(process.env.GLTF_TOOLS ?? '.', 'node_modules/watlas/dist/watlas.js');
const MASK = 1024;
/** How much closer the face is painted than hair and crown. */
const CLOSER = 2.3;
/** Texels between two charts. */
const GAP = 6;

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** The corners of a mesh as rows, and the way each face looks. */
function faces(at, index) {
  return Array.from({ length: index.length / 3 }, (_, f) => {
    const p = [0, 1, 2].map((k) => [0, 1, 2].map((c) => at[3 * index[3 * f + k] + c]));
    const n = cross(
      p[1].map((v, k) => v - p[0][k]),
      p[2].map((v, k) => v - p[0][k]),
    );
    const long = Math.hypot(...n) || 1;
    return { p, n: n.map((v) => v / long), ids: [index[3 * f], index[3 * f + 1], index[3 * f + 2]] };
  });
}
/** What a triangle covers of the sheet, in cells. Points on its edge do not count. */
function covered(p, { low, size }) {
  const [a, b, c] = p.map((q) => [((low[0] - q[2]) / size) * MASK, ((low[1] - q[1]) / size) * MASK]);
  const det = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
  const out = [];
  const span = (k, less) => Math[less ? 'floor' : 'ceil'](Math[less ? 'min' : 'max'](a[k], b[k], c[k]));
  for (let y = span(1, true); y <= span(1, false); y++)
    for (let x = span(0, true); x <= span(0, false); x++) {
      const [px, py] = [x + 0.5 - a[0], y + 0.5 - a[1]];
      const u = (px * (c[1] - a[1]) - (c[0] - a[0]) * py) / det;
      const v = ((b[0] - a[0]) * py - px * (b[1] - a[1])) / det;
      if (Math.min(u, v, 1 - u - v) > 0.02) out.push(y * MASK + x);
    }
  return out;
}
/** The faces that touch each face. */
function beside(all) {
  const near = new Map();
  for (const [f, { ids }] of all.entries())
    for (const i of ids) {
      if (!near.has(i)) near.set(i, []);
      near.get(i).push(f);
    }
  return (f) => all[f].ids.flatMap((i) => near.get(i));
}
/** Grows the sheet from the tip of the nose over all skin that looks ahead, and never twice over the same place. */
export function sheet(at, index, { nose, size }) {
  const all = faces(at, index);
  const touching = beside(all);
  const frame = { low: [nose[2] + size / 2, nose[1] + size / 2], size };
  const taken = new Set();
  const mine = new Set();
  const far = ({ p }) => Math.hypot(...[0, 1, 2].map((k) => (p[0][k] + p[1][k] + p[2][k]) / 3 - nose[k]));
  const start = all.map((t, f) => [far(t), f]).sort((a, b) => a[0] - b[0])[0][1];
  // What is put into a set while one walks through it comes up in its turn.
  const queue = new Set([start]);
  for (const f of queue) {
    const cells = all[f].n[0] < 0.22 ? null : covered(all[f].p, frame);
    if (!cells || cells.some((c) => taken.has(c))) continue;
    for (const c of cells) taken.add(c);
    mine.add(f);
    for (const g of touching(f)) queue.add(g);
  }
  return mine;
}
/**
 * Slivers without area get no place of their own. Each takes one spot of a neighbour's paint, on points that no other
 * face uses: a shared one would span charts and lay its colour over them.
 */
function shrunk(points, index) {
  let known = points.find((p) => p.atlasIndex >= 0);
  for (let i = 0; i < index.length; i += 3) {
    const three = [0, 1, 2].map((k) => points[index[i + k]]);
    known = three.find((p) => p.atlasIndex >= 0) ?? known;
    if (three.every((p) => p.atlasIndex >= 0)) continue;
    for (const [k, p] of three.entries()) index[i + k] = points.push({ xref: p.xref, uv: known.uv, atlasIndex: 0 }) - 1;
  }
}
async function charted(watlas, at, index) {
  const own = new watlas.Atlas();
  own.addMesh({
    vertexCount: at.length / 3,
    vertexPositionData: at,
    vertexPositionStride: 12,
    indexCount: index.length,
    indexData: index,
  });
  own.computeCharts({ maxIterations: 2, normalDeviationWeight: 1.4, normalSeamWeight: 1 });
  own.packCharts({ texelsPerUnit: 20000, padding: 2 });
  const mesh = own.getMesh(0);
  const ids = new Uint32Array(mesh.indexCount);
  mesh.getIndexArray(ids);
  const points = Array.from({ length: mesh.vertexCount }, (_, i) => mesh.getVertex(i));
  // Pages of the first packing lie beside each other.
  const wide = own.width + 64;
  const rows = points.map((v) => ({ from: v.xref, u: (v.uv[0] + v.atlasIndex * wide) / 20000, v: v.uv[1] / 20000 }));
  own.delete();
  return { rows, index: ids };
}
/** Charts of the head: `from` names the old point of each new one, `u` and `v` its place in a picture `side` wide. */
export async function charts(at, index, face, side) {
  const watlas = await import(pathToFileURL(lib));
  await watlas.Initialize();
  const rest = [];
  const front = [];
  for (let f = 0; f < index.length / 3; f++) {
    const ids = [index[3 * f], index[3 * f + 1], index[3 * f + 2]];
    (face.has(f) ? front : rest).push(...ids);
  }
  const { rows, index: out } = await charted(watlas, at, Uint32Array.from(rest));
  const list = [...out];
  const own = new Map();
  for (const i of front) {
    if (!own.has(i)) {
      own.set(i, rows.length);
      rows.push({ from: i, u: 10 - at[3 * i + 2] * CLOSER, v: 10 - at[3 * i + 1] * CLOSER });
    }
    list.push(own.get(i));
  }
  const flat = Float32Array.from(rows.flatMap((r) => [r.u, r.v]));
  const packed = (texelsPerUnit) => {
    const atlas = new watlas.Atlas();
    atlas.addUvMesh({
      vertexUvData: flat,
      vertexCount: rows.length,
      vertexStride: 8,
      indexData: Uint32Array.from(list),
      indexCount: list.length,
    });
    atlas.computeCharts({});
    atlas.packCharts({ resolution: side, texelsPerUnit, padding: GAP, bilinear: true });
    return atlas;
  };
  let [low, high] = [2000, 30000];
  for (let i = 0; i < 9; i++) {
    const middle = (low + high) / 2;
    const atlas = packed(middle);
    if (atlas.atlasCount === 1) low = middle;
    else high = middle;
    atlas.delete();
  }
  const atlas = packed(low);
  const mesh = atlas.getMesh(0);
  const last = new Uint32Array(mesh.indexCount);
  mesh.getIndexArray(last);
  const points = Array.from({ length: mesh.vertexCount }, (_, i) => mesh.getVertex(i));
  shrunk(points, last);
  console.log('charts', atlas.chartCount, 'texels a metre', Math.round(low), 'on the face', Math.round(low * CLOSER));
  const done = {
    index: last,
    from: Uint32Array.from(points, (p) => rows[p.xref].from),
    u: Float32Array.from(points, (p) => p.uv[0] / side),
    v: Float32Array.from(points, (p) => p.uv[1] / side),
  };
  atlas.delete();
  return done;
}
