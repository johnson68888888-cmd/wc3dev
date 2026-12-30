// Bakes the buildings of the horde camp: each in metres, its working parts cut loose or weighed, both detail levels and
// its own surfaces. Alone from the repository root: node native/bastion/tools/colony.mjs [B01 …]
import { existsSync, readFileSync as read, writeFileSync as write } from 'node:fs';
import * as T from 'three';
import { geom, getModel } from '../../../experiments/godot-siege/baker.mjs';
import { COLONY, PACKED_FOR } from '../../../games/bastion3d/src/data/horde-sites.ts';
import { cut, weigh } from './colony-parts.mjs';
import { flatten, levels, save } from './mesh-file.mjs';
import { skin } from './skins.mjs';
import { distant, replaceSurface } from './surfaces.mjs';

const DST = 'native/bastion/out/data/';
const ART = 'games/bastion3d/src/assets/legion/';
/** Every camp building leaves its gate towards the camera, except what is built into a wall or turns by itself. */
const EXIT = -Math.PI / 2;
const point = new T.Vector3();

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
  const old = levels(`${ART}${id}.lod`);
  const budget = Math.round(old ? old.length / 3 : part.geometry.index.count * 0.1);
  const changed = await replaceSurface(`legion/${id}`, part);
  const g = flatten(part, new T.Matrix4().makeScale(k, k, k).setPosition(...off));
  const full = Uint32Array.from(part.geometry.index.array);
  const low = changed || !old ? distant(part.geometry, budget) : old;
  const name = (p) => `colony-${id}${p ? `-${p}` : ''}`;
  weigh(id, g, [full, low]);
  const parts = cut(id, g, full, low).map((p) => ({
    name: p.name,
    ...save(DST, name(p.name), p.g ?? g, p.near, p.far, p.pivot),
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

export async function colony(asked = Object.keys(COLONY)) {
  const file = `${DST}colony.json`;
  const table = existsSync(file) ? JSON.parse(read(file, 'utf8')) : {};
  for (const id of asked) table[id] = await building(id);
  write(file, JSON.stringify(table));
}
if (import.meta.main) await colony(process.argv.length > 2 ? process.argv.slice(2) : undefined);
