// Brings the runaway god-body into the game, with his skeleton and every motion.
// Usage (GLTF_TOOLS and KTX_CLI set): node tools/calamity/engine.mjs <delivery> <rigged folder>
import path from 'node:path';
import { Vector3 } from 'three';
import { req } from '../characters/deps.mjs';
import { io } from '../pack-kit.mjs';
import { deliver } from './clips.mjs';
import { AHEAD, FLOOR } from './engine-bones.mjs';
import { MOVES, ROUND, SIZE } from './engine-moves.mjs';
import { GodBody } from './engine-rig.mjs';
import { parted, sharesOf } from './engine-skin.mjs';
import { reduce } from './kit.mjs';
import { animate, bind, build } from './skin-bake.mjs';

const { dequantize } = req('@gltf-transform/functions');
const [delivery, rigged] = process.argv.slice(2);
const id = 'R01';
const doc = await io.read(path.join(delivery, `models/${id}-engine/source.glb`));
await doc.transform(dequantize());
const prim = doc.getRoot().listMeshes()[0].listPrimitives()[0];
reduce(doc, prim, 110000, { POSITION: 3, NORMAL: 3, TEXCOORD_0: 2 });
const place = prim.getAttribute('POSITION');
place.setArray(Float32Array.from(place.getArray(), (v, i) => (i % 3 ? v : v - AHEAD)));
const at = new Vector3();
const main = Array.from({ length: place.getCount() }, (_, v) => {
  const own = Object.entries(sharesOf(at.fromArray(place.getArray(), v * 3)));
  return own.reduce((a, b) => (b[1] > a[1] ? b : a))[0];
});
const old = prim.getIndices().getArray();
const kept = parted(old, main);
const buffer = doc.getRoot().listBuffers()[0];
prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(Uint32Array.from(kept)).setBuffer(buffer));
console.log('parted', (old.length - kept.length) / 3, 'triangles');
const body = Object.assign(new GodBody(), { id, size: SIZE, floor: FLOOR });
bind(doc, prim, Object.keys(body.bones), (p) => sharesOf(p));
const joints = build(doc, prim, body);
const times = animate(doc, prim, joints, body, MOVES, ROUND);
await deliver({ doc, prim, id, times, rigged, shadow: 14000 });
