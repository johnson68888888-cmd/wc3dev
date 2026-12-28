// Bakes the buildings of the horde camp: each in metres, its working parts cut loose or weighed, both detail levels and
// its own surfaces. Alone from the repository root: node native/bastion/tools/colony.mjs [B01 …]
import { existsSync, readFileSync as read, writeFileSync as write } from 'node:fs';
import * as T from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { fine, geom, getModel } from '../../../experiments/godot-siege/baker.mjs';
import { COLONY, PACKED_FOR } from '../../../games/bastion3d/src/data/horde-sites.ts';
import { cut, weigh } from './colony-parts.mjs';
import { skin } from './skins.mjs';

const DST = 'native/bastion/out/data/';
const ART = 'games/bastion3d/src/assets/legion/';
/** Every camp building leaves its gate towards the camera, except what is built into a wall or turns by itself. */
const EXIT = -Math.PI / 2;
const point = new T.Vector3();

function levels(id) {
  const file = `${ART}${id}.lod`;
  if (!existsSync(file)) return;
  const bytes = read(file);
  const [count, size] = [bytes.readUInt32LE(0), bytes.readUInt32LE(4)];
  const out = new Uint32Array(count);
  MeshoptDecoder.decodeIndexBuffer(new Uint8Array(out.buffer), count, 4, bytes.subarray(12, 12 + size));
  return out;
}
/** Plain arrays of a part in the metres of its model. */
function flatten(part, place) {
  const { position, normal, tangent, uv, color } = part.geometry.attributes;
  const world = place.clone().multiply(part.matrixWorld);
  const turn = new T.Matrix3().getNormalMatrix(world);
  const along = new T.Matrix3().setFromMatrix4(world);
  const n = position.count;
  const out = { n, at: [], up: [], way: [], uv: [], ao: [], mask: new Array(n).fill(0) };
  for (let i = 0; i < n; i++) {
    out.at.push(point.fromBufferAttribute(position, i).applyMatrix4(world).toArray());
    out.up.push(point.fromBufferAttribute(normal, i).applyMatrix3(turn).normalize().toArray());
    out.way.push([...point.fromBufferAttribute(tangent, i).applyMatrix3(along).normalize().toArray(), tangent.getW(i)]);
    out.uv.push([uv.getX(i), uv.getY(i)]);
    out.ao.push(color ? color.getX(i) : 1);
  }
  return out;
}
/** One mesh file as client/city/forms.gd reads it, with a weight for every vertex behind its shade. */
function save(name, g, near, far, pivot = [0, 0, 0]) {
  const ids = new Map();
  const list = [near, far].map((from) => {
    const ix = new Uint32Array(from.length);
    for (let i = 0; i < from.length; i++) {
      if (!ids.has(from[i])) ids.set(from[i], ids.size);
      // The client winds triangles the other way round.
      ix[i + [0, 1, -1][i % 3]] = ids.get(from[i]);
    }
    return ix;
  });
  const order = [...ids.keys()];
  const pack = (rows) => Float32Array.from(order.flatMap((v) => rows[v]));
  const at = g.at.map((p) => p.map((v, k) => v - pivot[k]));
  const parts = [pack(at), pack(g.up), pack(g.way), pack(g.uv), pack(g.ao), pack(g.mask), ...list];
  write(`${DST}${name}.bin`, Buffer.concat(parts.map((a) => Buffer.from(a.buffer))));
  const top = Math.max(...order.map((v) => at[v][1]));
  return { mesh: name, n: ids.size, near: near.length, far: far.length, top, masked: true, pivot };
}
/** Scales a workshop to its ground as the web does, and sets it on it. */
function fitted(id, model) {
  const row = COLONY[id];
  if (!/^[SBEF]/.test(id)) return { k: 1, off: [0, 0, 0] };
  const turned = new T.Matrix4().makeRotationY(EXIT);
  const box = new T.Box3();
  for (const part of model.parts) {
    const p = part.geometry.attributes.position;
    for (let i = 0; i < p.count; i++)
      box.expandByPoint(point.fromBufferAttribute(p, i).applyMatrix4(part.matrixWorld).applyMatrix4(turned));
  }
  const size = box.getSize(new T.Vector3());
  const k = Math.min(row.w / size.x, row.depth / size.z);
  const mid = [(-k * (box.min.x + box.max.x)) / 2, -k * box.min.y, (-k * (box.min.z + box.max.z)) / 2];
  const off = point.fromArray(mid).applyMatrix4(turned.invert()).toArray();
  return { k, off };
}
async function building(id) {
  const model = await getModel(`legion/${id}`);
  const [part] = model.parts;
  const { k, off } = fitted(id, model);
  const g = flatten(part, new T.Matrix4().makeScale(k, k, k).setPosition(...off));
  const full = Uint32Array.from(part.geometry.index.array);
  const low = levels(id) ?? fine(part, Math.round(full.length * 0.1));
  const name = (p) => `colony-${id}${p ? `-${p}` : ''}`;
  weigh(id, g, [full, low]);
  const parts = cut(id, g, full, low).map((p) => ({
    name: p.name,
    ...save(name(p.name), p.g ?? g, p.near, p.far, p.pivot),
  }));
  geom[name()] = {};
  skin(`legion/${id}`, name(), DST);
  delete geom[name()];
  const row = COLONY[id];
  const grown = PACKED_FOR[id] ? row.w / PACKED_FOR[id] : 1;
  const out = {
    ground: [row.w, row.depth],
    high: row.h,
    yaw: id[0] === 'D' ? 0 : EXIT,
    size: grown,
    air: k * grown,
    off,
    parts,
  };
  if (row.range) out.shot = { range: row.range, rate: row.rate };
  if (id === 'T04') {
    const e = part.matrixWorld.elements;
    out.local = [e[0], e[5], e[10], e[12], e[13], e[14]];
  }
  console.log(id, parts.map((p) => `${p.name ?? 'body'} ${p.near / 3}/${p.far / 3}`).join(', '), out.air.toFixed(2));
  return out;
}

async function colony(asked = Object.keys(COLONY)) {
  const file = `${DST}colony.json`;
  const table = existsSync(file) ? JSON.parse(read(file, 'utf8')) : {};
  for (const id of asked) table[id] = await building(id);
  write(file, JSON.stringify(table));
}
await colony(process.argv.length > 2 ? process.argv.slice(2) : undefined);
