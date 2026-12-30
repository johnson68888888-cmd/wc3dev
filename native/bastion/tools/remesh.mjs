// Four buildings of the web game were reduced across the seams of their picture, so a third of their faces show strips
// of foreign colours. This reduces the untouched Tripo files again, to the same number of triangles and in the same
// place, and never across a seam. Run it after works.mjs:
// node native/bastion/tools/remesh.mjs [folder of the originals]
import { readFileSync as read, writeFileSync as write } from 'node:fs';
import * as T from 'three';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
import { parse } from '../../../experiments/godot-siege/baker.mjs';
import { catapultMount, FIRE_SCALE } from '../../../games/bastion3d/src/data/shots.ts';

import { barracks } from './facade.mjs';

const DATA = 'native/bastion/out/data/';
const ART = process.argv[2] ?? 'D:/w3cdev-art/tripo';
const ORIGINALS = {
  lordAltar: '01a297cb-ac64-7e86-bba5-cd418e508e1b',
  mercenaryCamp: '01a297cb-c286-77b7-b9a3-1a87e5464feb',
  house2: '01a28884-42ed-7b50-93b0-0d8f3cdabefd',
  catapult2: '01a28884-52db-7004-8efc-95ec6bdf50a5',
};
/** Metres of a cell when the nearest baked shade is looked up. */
const CELL = 0.12;
const table = JSON.parse(read(`${DATA}works.json`, 'utf8'));

const only = async (file) => (await parse(read(file))).parts[0];
function flat(attr, size) {
  const out = new Float32Array(attr.count * size);
  for (let i = 0; i < out.length; i++) out[i] = attr.getComponent(Math.floor(i / size), i % size);
  return out;
}

/** The corners, their shade and the two lists of a baked shape. */
function baked(row) {
  const b = read(`${DATA}${row.mesh}.bin`);
  const floats = (at, count) => new Float32Array(b.buffer.slice(b.byteOffset + at, b.byteOffset + at + count * 4));
  const { n } = row;
  return { at: floats(0, n * 3), normal: floats(n * 12, n * 3), shade: floats(n * 48, n) };
}

/** Turns the original as the game's own copy stands, then fits it into the same box. */
function seat(geo, copy, old) {
  geo.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(copy.getWorldQuaternion(new T.Quaternion())));
  const box = (attr) => new T.Box3().setFromBufferAttribute(attr);
  const [from, to] = [box(geo.attributes.position), box(new T.BufferAttribute(old.at, 3))];
  const [a, b] = [from, to].map((o) => o.getSize(new T.Vector3()));
  const ratios = b.divide(a).toArray();
  const scale = (ratios[0] + ratios[1] + ratios[2]) / 3;
  if (ratios.some((r) => Math.abs(r / scale - 1) > 0.012)) throw Error(`The original has another shape: ${ratios}`);
  const shift = to.getCenter(new T.Vector3()).sub(from.getCenter(new T.Vector3()).multiplyScalar(scale));
  geo.scale(scale, scale, scale).translate(...shift);
}

/** Looks up the shade of the nearest old corner that faces the same way. */
function shades(old) {
  const cells = new Map();
  const key = (x, y, z) => `${x},${y},${z}`;
  const cell = (v) => Math.floor(v / CELL);
  for (let i = 0; i < old.shade.length; i++) {
    const k = key(...[0, 1, 2].map((c) => cell(old.at[i * 3 + c])));
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push(i);
  }
  const score = (i, p, n) => {
    const far = Math.hypot(...[0, 1, 2].map((c) => old.at[i * 3 + c] - p[c]));
    const facing = [0, 1, 2].reduce((s, c) => s + old.normal[i * 3 + c] * n[c], 0);
    return far + 0.1 * (1 - facing);
  };
  const around = (p, r) => {
    const found = [];
    const [x, y, z] = p.map(cell);
    for (let i = -r; i <= r; i++)
      for (let j = -r; j <= r; j++)
        for (let k = -r; k <= r; k++) found.push(...(cells.get(key(x + i, y + j, z + k)) ?? []));
    return found;
  };
  return (p, n) => {
    let near = [];
    for (let r = 1; !near.length; r++) near = around(p, r);
    return old.shade[near.reduce((best, i) => (score(i, p, n) < score(best, p, n) ? i : best))];
  };
}

/** `triangles` of a list, and the picture stays whole. */
function reduce(ix, at, uv, triangles, error) {
  return MeshoptSimplifier.simplifyWithAttributes(ix, at, 3, uv, 2, [30, 30], null, triangles * 3, error)[0];
}

/**
 * The part of the siege engine a place belongs to, as siege-parts.ts cuts them: bed, frame, arm, load. The hard yellow
 * flame on the coals is left out: city/spirit.gd burns a real one there.
 */
function piece(y, z) {
  if (y < 0.72) return 0;
  if (z < -0.79 && y > 2.12) return y > 2.31 ? 4 : 3;
  return z < -0.12 && y > 1.05 && (y > 1.63 || Math.abs(y + z - 0.85) < 0.22) ? 2 : 1;
}
function cut(all, list, index) {
  const middle = (i, c) => (all.at[list[i] * 3 + c] + all.at[list[i + 1] * 3 + c] + all.at[list[i + 2] * 3 + c]) / 3;
  const out = [];
  for (let i = 0; i < list.length; i += 3)
    if (piece(middle(i, 1), middle(i, 2)) === index) out.push(list[i], list[i + 1], list[i + 2]);
  return Uint32Array.from(out);
}

/** Writes the corners that either list uses. The client winds triangles the other way round. */
function save(row, all, near, far) {
  const ids = new Map();
  const lists = [near, far].map((from) =>
    Uint32Array.from(from, (_, i) => {
      const v = from[i + [0, 1, -1][i % 3]];
      if (!ids.has(v)) ids.set(v, ids.size);
      return ids.get(v);
    }),
  );
  const pick = (a, size) =>
    Float32Array.from([...ids.keys()].flatMap((v) => [...a.subarray(v * size, (v + 1) * size)]));
  const parts = [pick(all.at, 3), pick(all.normal, 3), pick(all.tangent, 4), pick(all.uv, 2), pick(all.shade, 1)];
  write(`${DATA}${row.mesh}.bin`, Buffer.concat([...parts, ...lists].map((a) => Buffer.from(a.buffer))));
  row.n = ids.size;
  row.near = near.length;
  row.far = far.length;
  row.top = near.reduce((top, v) => Math.max(top, all.at[v * 3 + 1]), 0);
}

/** The reduced original in the place of the old shape, with its baked shade. */
async function rebuild(key, row) {
  const old = baked(row);
  const { geometry: geo } = await only(`${ART}/${ORIGINALS[key]}/${key}.glb`);
  // Files packed in whole numbers would round while they are turned and scaled.
  const sizes = { position: 3, normal: 3, tangent: 4, uv: 2 };
  for (const [name, size] of Object.entries(sizes))
    geo.setAttribute(name, new T.BufferAttribute(flat(geo.attributes[name], size), size));
  seat(geo, await only(`art/buildings/${key}/source.glb`), old);
  const { position, normal, tangent, uv } = geo.attributes;
  const all = { at: position.array, normal: normal.array, tangent: tangent.array, uv: uv.array };
  const near = reduce(Uint32Array.from(geo.index.array), all.at, all.uv, row.near / 3, 0.05);
  const far = reduce(near, all.at, all.uv, row.far / 3, 0.2);
  const shade = shades(old);
  all.shade = new Float32Array(position.count);
  for (const v of new Set(near))
    all.shade[v] = shade([...all.at.subarray(v * 3, v * 3 + 3)], [...all.normal.subarray(v * 3, v * 3 + 3)]);
  console.log(key, `near ${row.near / 3} -> ${near.length / 3}`, `far ${row.far / 3} -> ${far.length / 3}`);
  return { geo, all, near, far };
}

/** The parts of the engine lie across it, larger, and what swings turns about its axle. */
function engine({ geo, all, near, far }) {
  geo.rotateY(Math.PI / 2);
  const lists = [0, 1, 2, 3].map((i) => [near, far].map((list) => cut(all, list, i)));
  geo.scale(FIRE_SCALE, FIRE_SCALE, FIRE_SCALE);
  const mount = catapultMount(true);
  for (const [i, name] of ['Bed', 'Frame', 'Arm', 'Load'].entries()) {
    if (i === 2) geo.translate(0, -mount.y, -mount.z);
    save(table[`catapult2${name}`][0], all, ...lists[i]);
  }
}

for (const key of Object.keys(ORIGINALS)) {
  const row = table[key].find((r) => r.paint === key);
  const made = await rebuild(key, row);
  save(row, made.all, made.near, made.far);
  if (key === 'catapult2') engine(made);
}
write(`${DATA}works.json`, JSON.stringify(table));
barracks(DATA);
