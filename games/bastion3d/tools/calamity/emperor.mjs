// Brings the bone emperor into the game: fewer triangles, a skeleton of his own and every motion.
// Usage (GLTF_TOOLS and KTX_CLI set): node tools/calamity/emperor.mjs <delivery> <rigged folder>   (see README.md)
import path from 'node:path';
import { req } from '../characters/deps.mjs';
import { io } from '../pack-kit.mjs';
import { deliver } from './clips.mjs';
import { restOf, weightsOf } from './emperor-bones.mjs';
import { FLOOR, MOVES, SIZE } from './emperor-moves.mjs';
import { BoneEmperor } from './emperor-rig.mjs';
import { reduce } from './kit.mjs';
import { animate, bind, build } from './skin-bake.mjs';

const { dequantize } = req('@gltf-transform/functions');
const [delivery, rigged] = process.argv.slice(2);
const TRIANGLES = 110000;
const SHADOW = 14000;
const attrs = { POSITION: 3, NORMAL: 3, TEXCOORD_0: 2 };
/** The vertices of pieces that hang free of the body: his two outer horns. */
function looseOf(P, index) {
  const of = new Map();
  const slot = Array.from({ length: P.length / 3 }, (_, v) => {
    const key = [0, 1, 2].map((e) => Math.round(P[v * 3 + e] * 1e5)).join();
    if (!of.has(key)) of.set(key, v);
    return of.get(key);
  });
  const up = Int32Array.from(slot, (_, v) => v);
  const top = (v) => {
    let r = v;
    while (up[r] !== r) r = up[r] = up[up[r]];
    return r;
  };
  for (let i = 0; i < index.length; i += 3) for (const k of [1, 2]) up[top(slot[index[i]])] = top(slot[index[i + k]]);
  const size = new Map();
  for (const v of slot) size.set(top(v), (size.get(top(v)) ?? 0) + 1);
  const body = [...size].sort((a, b) => b[1] - a[1])[0][0];
  return slot.map((v) => top(v) !== body);
}
const doc = await io.read(path.join(delivery, 'models/K24-bone-emperor/source.glb'));
await doc.transform(dequantize());
const prim = doc.getRoot().listMeshes()[0].listPrimitives()[0];
reduce(doc, prim, TRIANGLES, attrs);
const body = Object.assign(new BoneEmperor(), { id: 'K24', size: SIZE, floor: FLOOR });
body.rest = Object.fromEntries(Object.entries(body.bones).map(([n, b]) => [n, restOf(b)]));
const loose = looseOf(prim.getAttribute('POSITION').getArray(), prim.getIndices().getArray());
bind(doc, prim, Object.keys(body.bones), (p, v) => weightsOf(p, loose[v]));
const joints = build(doc, prim, body);
const times = animate(doc, prim, joints, body, MOVES, 4 * Math.PI);
await deliver({ doc, prim, id: 'K24', times, rigged, shadow: SHADOW });
