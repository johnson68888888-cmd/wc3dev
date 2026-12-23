// Packs the rigged machines for the page: KTX2 textures, resampled motions and a coarse index for the shadow.
// Usage (GLTF_TOOLS and KTX_CLI set): node tools/sky/dress.mjs <rigged folder> [id...]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { req } from '../characters/deps.mjs';
import { toKtx2 } from '../ktx2.mjs';
import { coarse, io, layout, MeshoptEncoder } from '../pack-kit.mjs';
import { CAST } from './cast.mjs';

const { resample, reorder } = req('@gltf-transform/functions');
const [rigged, ...only] = process.argv.slice(2);
const GAME = fileURLToPath(new URL('../../src/assets/sky/', import.meta.url));

for (const file of fs.readdirSync(rigged)) {
  const id = path.basename(file, '.glb');
  if (!CAST[id] || (only.length && !only.includes(id))) continue;
  const doc = await io.readBinary(fs.readFileSync(path.join(rigged, file)));
  await doc.transform(reorder({ encoder: MeshoptEncoder, target: 'performance' }), resample({ tolerance: 2e-4 }));
  const prim = doc.getRoot().listMeshes()[0].listPrimitives()[0];
  layout(doc, prim);
  fs.writeFileSync(path.join(GAME, `${id}.lod`), coarse(prim, CAST[id].lod));
  const glb = await toKtx2(Buffer.from(await io.writeBinary(doc)));
  fs.writeFileSync(path.join(GAME, `${id}.glb`), glb);
  console.log(id, prim.getIndices().getCount() / 3, 'triangles', (glb.length / 1e6).toFixed(1), 'MB');
}
