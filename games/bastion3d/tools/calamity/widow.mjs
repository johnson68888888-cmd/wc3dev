// Brings both forms of the pale widow into the game, each with her skeleton and every motion.
// Usage (GLTF_TOOLS and KTX_CLI set): node tools/calamity/widow.mjs <delivery> <rigged folder> [ID ...]
import path from 'node:path';
import { Vector3 } from 'three';
import { req, sharp } from '../characters/deps.mjs';
import { io } from '../pack-kit.mjs';
import { deliver } from './clips.mjs';
import { reduce } from './kit.mjs';
import { animate, bind, build } from './skin-bake.mjs';
import { WIDOWS } from './widow-bones.mjs';
import { movesOf, ROUND, SIZES } from './widow-moves.mjs';
import { PaleWidow } from './widow-rig.mjs';
import { WidowSkin } from './widow-skin.mjs';

const { dequantize } = req('@gltf-transform/functions');
const [delivery, rigged, ...only] = process.argv.slice(2);
const TRIANGLES = 95000;
const SHADOW = 13000;
const attrs = { POSITION: 3, NORMAL: 3, TEXCOORD_0: 2 };
/** Vertex -> its colour in the art's picture. */
async function painter(prim) {
  const N = 1024;
  const image = Buffer.from(prim.getMaterial().getBaseColorTexture().getImage());
  const ink = await sharp(image).resize(N, N).removeAlpha().raw().toBuffer();
  const U = prim.getAttribute('TEXCOORD_0').getArray();
  const cell = (u) => Math.min(N - 1, Math.max(0, Math.floor(u * N)));
  return (v) => {
    const at = (cell(U[v * 2 + 1]) * N + cell(U[v * 2])) * 3;
    return [ink[at], ink[at + 1], ink[at + 2]];
  };
}
/** Where her wings touch what is before them a few triangles would be drawn out. */
function part(doc, prim, main) {
  const out = (v) => /^W[RL][C-P]/.test(main[v]);
  const old = prim.getIndices().getArray();
  const kept = [];
  for (let i = 0; i < old.length; i += 3) {
    const three = [old[i], old[i + 1], old[i + 2]];
    if (!(three.some(out) && three.some((v) => !main[v].startsWith('W')))) kept.push(...three);
  }
  const buffer = doc.getRoot().listBuffers()[0];
  prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(Uint32Array.from(kept)).setBuffer(buffer));
  console.log('parted', (old.length - kept.length) / 3, 'triangles');
}
for (const form of Object.values(WIDOWS)) {
  const { id, ahead, aside, floor } = form;
  if (only.length && !only.includes(id)) continue;
  const doc = await io.read(path.join(delivery, `models/${id}-widow/source.glb`));
  await doc.transform(dequantize());
  const prim = doc.getRoot().listMeshes()[0].listPrimitives()[0];
  reduce(doc, prim, TRIANGLES, attrs);
  const place = prim.getAttribute('POSITION');
  place.setArray(Float32Array.from(place.getArray(), (v, i) => v - [ahead, 0, aside][i % 3]));
  const body = Object.assign(new PaleWidow(form), { id, size: SIZES[id], floor });
  const skin = new WidowSkin(form, await painter(prim));
  const at = new Vector3();
  const main = Array.from({ length: place.getCount() }, (_, v) => {
    const own = Object.entries(skin.of(at.fromArray(place.getArray(), v * 3).clone(), v));
    return own.reduce((a, b) => (b[1] > a[1] ? b : a))[0];
  });
  if (id === 'V13') part(doc, prim, main);
  bind(doc, prim, Object.keys(body.bones), (p, v) => skin.of(p, v));
  const joints = build(doc, prim, body);
  const times = animate(doc, prim, joints, body, movesOf(id), ROUND);
  await deliver({ doc, prim, id, times, rigged, shadow: SHADOW });
}
