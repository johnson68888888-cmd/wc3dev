// Cuts a body anew from its sculpture where the first reduction tore its cloth: along the seams of its picture, so it
// keeps its old skin. Writes art/<body>/detail/bind.glb, which bind.mjs puts in the place of the torn one.
// Name the bodies, or none for all. GLTF_TOOLS points at @gltf-transform/cli. Reads D:/w3cdev-art/tripo or RAW_ART.
import { mkdirSync } from 'node:fs';
import { softened } from './regal-mesh.mjs';
import { read } from './regal-read.mjs';
import { bound } from './visage-bind.mjs';
import { packed, parted, rows } from './visage-mesh.mjs';

const RAW = `${process.env.RAW_ART ?? 'D:/w3cdev-art'}/tripo/`;
/** The Tripo task of each, and the triangles it may have. */
const TORN = { 'arcane/U06': ['01a2a20b-9ad6-76c4-9062-0199233af2aa', 22000] };

for (const [name, [task, triangles]] of Object.entries(TORN)) {
  if (process.argv.length > 2 && !process.argv.includes(name)) continue;
  const raw = softened(read(`${RAW + task}/model.glb`), 2);
  const { index, ids } = packed(parted(raw, () => 'body', { first: 600000, body: triangles }).body);
  const [u, v] = [raw.u, raw.v].map((row) => Float32Array.from(ids, (i) => row[i]));
  const dir = `art/${name}/`;
  mkdirSync(`${dir}detail`, { recursive: true });
  await bound(`${dir}source.glb`, `${dir}detail/bind.glb`, raw, [{ ...rows(raw, ids), u, v, index, ids }]);
}
