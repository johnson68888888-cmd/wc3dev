// Additional coarse indices for articulated towers and power plants. Run after packing any P or T model.
// Keep the largest piece's existing .lod. One extra request serves all the smaller parts in the district.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { req } from '../characters/deps.mjs';
import { coarse, io } from '../pack-kit.mjs';
import { CAST } from './cast.mjs';

const { dequantize } = req('@gltf-transform/functions');
const dir = new URL('../../src/assets/sky/', import.meta.url);
const chunks = [];
const partKeys = new Set();
for (const [id, spec] of Object.entries(CAST)) {
  if (!/^[PT]/.test(id)) continue;
  const model = await io.read(fileURLToPath(new URL(`${id}.glb`, dir)));
  await model.transform(dequantize());
  const parts = model
    .getRoot()
    .listMeshes()
    .flatMap((m) => m.listPrimitives());
  const count = (p) => p.getIndices().getCount() / 3;
  const main = parts.reduce((a, b) => (count(a) >= count(b) ? a : b));
  let before = 0;
  let after = 0;
  for (const p of parts) {
    const vertices = p.getAttribute('POSITION').getCount();
    const key = `${id}/${vertices}/${count(p)}`;
    if (partKeys.has(key)) throw Error(`Ambiguous part: ${key}`);
    partKeys.add(key);
    if (p === main || count(p) < 640) continue;
    const target = Math.max(320, Math.round((count(p) * spec.lod) / spec.tris));
    const data = coarse(p, target);
    // Fixed 16-byte header: id, original position count, original index count, byte length of the .lod.
    const header = Buffer.alloc(16);
    header.write(id);
    header.writeUInt32LE(vertices, 4);
    header.writeUInt32LE(count(p) * 3, 8);
    header.writeUInt32LE(data.length, 12);
    chunks.push(header, data);
    before += count(p);
    after += data.readUInt32LE(0) / 3;
  }
  console.log(id, before, '->', after);
}
const data = Buffer.concat(chunks);
fs.writeFileSync(new URL('gear.lod', dir), data);
console.log(chunks.length / 2, 'additional coarse parts,', data.length, 'bytes');
