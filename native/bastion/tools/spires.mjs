// Bakes the seven towers of the arcane court and their two loose parts, each in metres as it stands on the field.
// Alone from the repository root: node native/bastion/tools/spires.mjs
import { writeFileSync as write } from 'node:fs';
import * as T from 'three';
import { fine, geom, getModel } from '../../../experiments/godot-siege/baker.mjs';
import { LANCE_HINGE, LANCE_SEAT, SPIRE } from '../../../games/bastion3d/src/data/arcane-lab.ts';
import { flatten, levels, save } from './mesh-file.mjs';
import { skin } from './skins.mjs';

const DST = 'native/bastion/out/data/';
const ART = 'games/bastion3d/src/assets/arcane/';
/** Loose parts: whose they are and where they sit on their tower (games/bastion3d/src/arcane/piece.ts). */
const LOOSE = { C01: { on: 'T01', y: 0.32, z: -0.57 }, C05: { on: 'T05', ...LANCE_SEAT } };
const WARM = ['T02'];
const glide = (a, b, v) => {
  const u = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

const table = {};
for (const id of [...Object.keys(SPIRE), ...Object.keys(LOOSE)]) {
  const model = await getModel(`arcane/${id}`);
  if (model.parts.length !== 1) throw Error(`${id} has ${model.parts.length} parts`);
  const [part] = model.parts;
  const { size } = SPIRE[LOOSE[id]?.on ?? id];
  const g = flatten(part, new T.Matrix4().makeScale(size, size, size));
  // Only what stands on the lance's ring tips with its barrel.
  if (id === 'C05') g.mask = g.at.map((p) => glide(0.55, 1.35, p[1] / size));
  const full = Uint32Array.from(part.geometry.index.array);
  const low = levels(`${ART}${id}.lod`, false) ?? fine(part, Math.round(full.length * 0.1));
  const key = `spire-${id}`;
  geom[key] = {};
  skin(`arcane/${id}`, key, DST);
  delete geom[key];
  const seat = LOOSE[id] && [0, LOOSE[id].y * size, LOOSE[id].z * size];
  const spire = { warm: WARM.includes(id), hinge: LANCE_HINGE.y * size, seat };
  table[key] = [{ ...save(DST, key, g, full, low), paint: key, spire }];
  if (seat) table[`spire-${LOOSE[id].on}`][0].spire.loose = key;
  console.log(key, full.length / 3, low.length / 3, table[key][0].top.toFixed(1));
}
write(`${DST}spires.json`, JSON.stringify(table));
