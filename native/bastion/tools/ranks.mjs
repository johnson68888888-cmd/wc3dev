// The rows behind the front line keep the foreground atlas, corrected poses and normal response.
// Store only a source vertex for each moving point, the UV on this side of a seam and the index list.
import { readFileSync as read, statSync, writeFileSync as write } from 'node:fs';
import * as T from 'three';
import { MeshoptSimplifier as simplify } from 'three/addons/libs/meshopt_simplifier.module.js';
import { distance } from './distant.mjs';
import { prepare } from './ram.mjs';
import { dressed, soldier } from './wardrobe.mjs';
import { charts } from './weave.mjs';

const budgets = {
  'walker-a': 3800,
  'walker-b': 3800,
  runner: 3900,
  fatty: 4200,
  ram: 9400,
  elite: 7600,
  guardsman: 8200,
  mortar: 7200,
};

const half = Float32Array.from({ length: 65536 }, (_, i) => T.DataUtils.fromHalfFloat(i));
function positions(n, offset, { vat, lookup, row }) {
  const stride = 4 * row.width * row.rows;
  const poses = new Float32Array(n * row.poses * 3);
  for (let j = 0; j < n; j++) {
    const v = lookup.get(j + offset);
    if (v === undefined) continue;
    for (let i = 0, a = v * 4; i < row.poses; i++, a += stride) {
      for (let c = 0; c < 3; c++) poses[3 * (n * i + j) + c] = half[vat[a + c]];
    }
  }
  return poses;
}
function height(n, points) {
  let low = Number.POSITIVE_INFINITY;
  let high = Number.NEGATIVE_INFINITY;
  for (let j = 60 * n * 3 + 1; j < 61 * n * 3; j += 3) {
    high = Math.max(high, points[j]);
    low = Math.min(low, points[j]);
  }
  return high - low;
}

// An edge that is short at rest can tether a sleeve to the body in a later frame.
// Keep its one-ring neighbourhood and let the simplifier spend the reduction elsewhere.
function watch(p, ix, positions, lock, low) {
  const n = p.count;
  const threshold = 0.042 * height(n, positions);
  function dist(f, i, j) {
    const a = (f * n + i) * 3;
    const b = (f * n + j) * 3;
    const x = positions[a] - positions[b];
    const y = positions[a + 1] - positions[b + 1];
    const z = positions[a + 2] - positions[b + 2];
    return Math.sqrt(x * x + y * y + z * z);
  }
  const touch = new Uint8Array(n);
  let count = 0;
  for (let i = 0; i < low.length; i++) {
    const a = low[i];
    const b = low[i % 3 === 2 ? i - 2 : i + 1];
    const rest = dist(60, a, b);
    const bound = Math.max(rest * 2.68, rest + threshold);
    for (let f = 0; f < positions.length / (3 * n); f++)
      if (dist(f, a, b) > bound) {
        touch[a] = touch[b] = 1;
        count++;
        break;
      }
  }
  if (!count) return 0;
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i];
    const b = ix[i + 1];
    const c = ix[i + 2];
    if (touch[a] || touch[b] || touch[c]) lock[a] = lock[b] = lock[c] = 1;
  }
  return count;
}
function folds(g, target, offset, samples) {
  const { position: p, uv } = g.attributes;
  if (g.index.count <= target * 3) return g.index.array;
  const pts = positions(p.count, offset, samples);
  const lock = new Uint8Array(p.count);
  const part = (ix, flags) =>
    simplify.simplifyWithAttributes(
      Uint32Array.from(ix),
      p.array,
      3,
      uv.array,
      2,
      [0.8, 0.8],
      lock,
      target * 3,
      0.15,
      flags,
    )[0];
  let low;
  for (let iter = 0; iter < 5; iter++) {
    low = part(g.index.array, ['Prune']);
    if (low.length > target * 3 * 1.04) low = part(low, ['Prune', 'Permissive']);
    if (!low.length) throw Error('Empty formation mesh');
    if (!watch(p, g.index.array, pts, lock, low)) break;
  }
  return low;
}

function append(batch, g, low, offset, lookup) {
  const colors = charts(g, low);
  const { uv } = g.attributes;
  const pairs = new Map();
  for (let i = 0; i < low.length; i++) {
    // The game is clockwise. Its source meshes are counterclockwise.
    const j = i % 3 === 0 ? i : i % 3 === 1 ? i + 1 : i - 1;
    const v = low[j];
    const paint = colors[j];
    const id = v * uv.count + paint;
    if (!pairs.has(id)) {
      const point = lookup.get(v + offset);
      if (point === undefined) throw Error('Unknown vertex in formation');
      pairs.set(id, batch.source.length);
      batch.source.push(point);
      batch.uv.push(uv.getX(paint), uv.getY(paint));
    }
    batch.indices.push(pairs.get(id));
  }
}

export function formation(key, { part, shapes }, row, vat) {
  const lookup = new Map();
  for (const i of part.geometry.index.array) if (!lookup.has(i)) lookup.set(i, lookup.size);
  if (lookup.size !== row.n) throw Error(`Inconsistent formation on ${key}`);
  const batch = { source: [], uv: [], indices: [] };
  const budget = budgets[key] ?? 6100;
  const share = shapes.length === 3 ? 0.15 : 0.2;
  let offset = 0;
  for (const [i, g] of shapes.entries()) {
    const target = Math.round(budget * (i === 0 ? 1 - share * (shapes.length - 1) : share));
    const low = folds(g, target, offset, { lookup, vat, row });
    append(batch, g, low, offset, lookup);
    offset += g.attributes.position.count;
  }
  return batch;
}

export async function ranks(dst) {
  const file = `${dst}geometry.json`;
  const table = JSON.parse(read(file));
  const recipe = Math.max(
    statSync(import.meta.filename).mtimeMs,
    statSync(new URL('./weave.mjs', import.meta.url)).mtimeMs,
  );
  let changed = false;
  for (const key of ['hammer-guard', 'hammer']) if (distance(dst, key, table)) changed = true;
  for (const key of [...dressed, 'ram']) {
    if (distance(dst, key, table)) changed = true;
    const path = `${dst + key}.ranks`;
    const row = table[key];
    const time = Math.max(recipe, statSync(`${dst + key}.meshbin`).mtimeMs, statSync(`${dst + key}.vat`).mtimeMs);
    const prior = statSync(path, { throwIfNoEntry: false });
    if (prior?.mtimeMs >= time && prior.size === 4 * (3 * row.ranked + row.ranks)) continue;
    const data = read(`${dst + key}.vat`);
    const vat = new Uint16Array(data.buffer, data.byteOffset, data.length / 2);
    const rig = key === 'ram' ? await prepare() : await soldier(key);
    const batch = formation(key, rig, row, vat);
    const parts = [Uint32Array.from(batch.source), Float32Array.from(batch.uv), Uint32Array.from(batch.indices)];
    row.ranked = batch.source.length;
    row.ranks = batch.indices.length;
    write(path, Buffer.concat(parts.map((v) => Buffer.from(v.buffer))));
    changed = true;
  }
  if (changed) write(file, JSON.stringify(table));
}

if (import.meta.main) await ranks('native/bastion/out/data/');
