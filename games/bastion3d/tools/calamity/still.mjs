// Brings the calamities' unmoving pieces into the game: their nests and their weapons, in metres, standing on the
// ground. Usage (GLTF_TOOLS and KTX_CLI set): node tools/calamity/still.mjs <delivery> <rigged> [ID ...]
import fs from 'node:fs';
import path from 'node:path';
import { Matrix4, Vector3 } from 'three';
import { req } from '../characters/deps.mjs';
import { toKtx2 } from '../ktx2.mjs';
import { coarse, io, layout, MeshoptEncoder } from '../pack-kit.mjs';
import { at, reduce } from './kit.mjs';

const { reorder, dequantize, prune } = req('@gltf-transform/functions');
const [delivery, rigged, ...only] = process.argv.slice(2);
/** `size`: metres to one unit of the art; `turn`: how far the art's front is from +z, in degrees; `far`: its shadow. */
const STILLS = {
  B01: { from: 'B01-citadel', size: 55, turn: 90, triangles: 80000, far: 9000 },
  B04: { from: 'B04-matron', size: 36, turn: 90, triangles: 60000, far: 9000 },
};
const attrs = { POSITION: 3, NORMAL: 3, TEXCOORD_0: 2 };
const GAME = at('src/assets/calamity/');

for (const [id, { from, size, turn, triangles, far }] of Object.entries(STILLS)) {
  if (only.length && !only.includes(id)) continue;
  const doc = await io.read(path.join(delivery, 'models', from, 'source.glb'));
  await doc.transform(dequantize());
  const prim = doc.getRoot().listMeshes()[0].listPrimitives()[0];
  reduce(doc, prim, triangles, attrs);
  const [P, N] = ['POSITION', 'NORMAL'].map((n) => prim.getAttribute(n));
  const spin = new Matrix4().makeRotationY((-turn * Math.PI) / 180);
  const v = new Vector3();
  const [p, n] = [Float32Array.from(P.getArray()), Float32Array.from(N.getArray())];
  let floor = 9;
  for (let i = 1; i < p.length; i += 3) floor = Math.min(floor, p[i]);
  for (let i = 0; i < p.length; i += 3) {
    v.set(p[i], p[i + 1] - floor, p[i + 2])
      .multiplyScalar(size)
      .applyMatrix4(spin)
      .toArray(p, i);
    v.fromArray(n, i).applyMatrix4(spin).toArray(n, i);
  }
  P.setArray(p);
  N.setArray(n);
  await doc.transform(prune());
  fs.writeFileSync(path.join(rigged, `${id}.glb`), await io.writeBinary(doc));
  await doc.transform(reorder({ encoder: MeshoptEncoder, target: 'performance' }));
  layout(doc, prim);
  fs.writeFileSync(path.join(GAME, `${id}.lod`), coarse(prim, far));
  const glb = await toKtx2(Buffer.from(await io.writeBinary(doc)));
  fs.writeFileSync(path.join(GAME, `${id}.glb`), glb);
  console.log(id, prim.getIndices().getCount() / 3, 'triangles', (glb.length / 1e6).toFixed(1), 'MB');
}
