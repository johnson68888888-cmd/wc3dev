// Bakes the sixteen machines of the sky forge, each moving part as a mesh about its own hinge, in metres of the field
// and with its nose along +x as in the web game. Rockets and the great missile are baked once more to fly by
// themselves. Alone from the repository root: node native/bastion/tools/mechs.mjs
import { readFileSync as read, writeFileSync as write } from 'node:fs';
import * as T from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { getModel } from '../../../experiments/godot-siege/baker.mjs';
import { FORGE_SIZE } from '../../../games/bastion3d/src/data/sky-units.ts';
import { unfold } from './joints.mjs';
import { ART, mechParts } from './mech-parts.mjs';
import { flatten, levels, save } from './mesh-file.mjs';
import { panel } from './steel.mjs';

const DST = 'native/bastion/out/data/';
/** Parts that also fly alone: whose, and the turn that undoes how it lies on its rack (sky/flight-view.ts). */
const FLOWN = { T07: ['rocket0', 0], T09: ['missile', 0.4] };
const IDS = ['P01', 'P02', 'P03', 'P04', 'P05', 'P06', 'T01', 'T02', 'T03', 'T04', 'T05', 'T06', 'T07', 'T08', 'T09'];

/** Coarse indices of the smaller parts (games/bastion3d/tools/sky/gear.mjs), by model, vertices and indices. */
function gears() {
  const file = read(`${ART}gear.lod`);
  const out = new Map();
  for (let at = 0; at < file.length; ) {
    const [n, count, bytes] = [4, 8, 12].map((k) => file.readUInt32LE(at + k));
    const list = file.subarray(at + 16, at + 16 + bytes);
    const size = n > 65536 ? 4 : 2;
    const ix = new (size === 4 ? Uint32Array : Uint16Array)(list.readUInt32LE(0));
    MeshoptDecoder.decodeIndexBuffer(new Uint8Array(ix.buffer), ix.length, size, list.subarray(4));
    out.set(`${file.toString('latin1', at, at + 3)}/${n}/${count}`, Uint32Array.from(ix));
    at += 16 + bytes;
  }
  return out;
}
await MeshoptDecoder.ready;
const small = gears();
/** Moves the middle of a loose piece to its origin and lays it along +x. */
function level(g, tilt) {
  const box = new T.Box3().setFromPoints(g.at.map((p) => new T.Vector3(...p)));
  const mid = box.getCenter(new T.Vector3());
  const turn = new T.Matrix4().makeRotationZ(tilt);
  const v = new T.Vector3();
  g.at = g.at.map((p) =>
    v
      .set(...p)
      .sub(mid)
      .applyMatrix4(turn)
      .toArray(),
  );
  g.up = g.up.map((p) =>
    v
      .set(...p)
      .applyMatrix4(turn)
      .toArray(),
  );
  g.way = g.way.map(([x, y, z, w]) => [...v.set(x, y, z).applyMatrix4(turn).toArray(), w]);
}

const table = {};
const place = new T.Matrix4().makeScale(FORGE_SIZE, FORGE_SIZE, FORGE_SIZE);
for (const id of [...IDS, 'T10']) {
  const model = await getModel(`sky/${id}`);
  const key = `mech-${id}`;
  const parts = mechParts(id);
  const hinge = parts.map((p) => [...p.at]);
  for (const [i, p] of parts.entries()) if (p.up >= 0) hinge[i] = hinge[i].map((v, k) => v + hinge[p.up][k]);
  const meshes = parts.map(({ name }) => {
    const own = model.parts.filter((m) => m.name.replace(/-mesh$/, '') === name);
    if (own.length !== 1) throw Error(`${id}: ${own.length} meshes for ${name}`);
    return own[0];
  });
  const size = (m) => m.geometry.index.count;
  const main = meshes.reduce((a, b) => (size(a) >= size(b) ? a : b));
  for (const [suffix, file] of [
    ['', 'baseColor.jpeg'],
    ['-orm', 'metallicRoughness.jpeg'],
    ['-n', 'normal.png'],
  ]) {
    const root = `art/sky/${id}/`;
    const full = !suffix && id !== 'T10';
    panel(root + (full ? 'detail/pigment.jpg' : file), suffix, DST + key + suffix + '.png', full ? 2048 : 1024);
  }
  const lod = levels(`${ART}${id}.lod`, false);
  table[key] = parts.map(({ name, up, at }, i) => {
    const part = meshes[i];
    const g0 = part.geometry;
    const old = part === main ? lod : small.get(`${id}/${g0.attributes.position.count}/${g0.index.count}`);
    const { full, low } = unfold(part, old ?? g0.index.array);
    const g = flatten(part, place);
    const file = i ? `${key}-${name}` : key;
    const row = { ...save(DST, file, g, full, low, hinge[i]), paint: key, mech: { name, up, at } };
    if (FLOWN[id]?.[0] === name) {
      const free = flatten(part, place);
      level(free, FLOWN[id][1]);
      table[`flown-${id}`] = [{ ...save(DST, `flown-${id}`, free, full, low), paint: key, mech: {} }];
    }
    return row;
  });
  const sum = (k) => table[key].reduce((n, r) => n + r[k] / 3, 0);
  console.log(key, table[key].length, sum('near'), sum('far'));
}
write(`${DST}mechs.json`, JSON.stringify(table));
