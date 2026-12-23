// Brings the rift crown matriarch into the game: a skeleton for the four-scythed serpent, and every motion.
// Usage (GLTF_TOOLS and KTX_CLI set): node tools/calamity/matriarch.mjs <delivery of M34> <rigged folder>
import path from 'node:path';
import { Vector3 } from 'three';
import { req } from '../characters/deps.mjs';
import { io } from '../pack-kit.mjs';
import { deliver } from './clips.mjs';
import { MID, parted, partsOf, weightsOf } from './matriarch-bones.mjs';
import { MOVES, SIZE } from './matriarch-moves.mjs';
import { FLOOR, Matriarch } from './matriarch-rig.mjs';
import { animate, bind, build } from './skin-bake.mjs';

const { dequantize } = req('@gltf-transform/functions');
const [delivery, rigged] = process.argv.slice(2);
const SHADOW = 14000;

const doc = await io.read(path.join(delivery, 'M34.glb'));
await doc.transform(dequantize());
const prim = doc.getRoot().listMeshes()[0].listPrimitives()[0];
prim.setAttribute('TANGENT', null);
const body = Object.assign(new Matriarch(), { id: 'M33', size: SIZE, floor: FLOOR, mid: MID });
const [P, index] = [prim.getAttribute('POSITION').getArray(), prim.getIndices()];
const parts = partsOf(P, index.getArray());
const shares = parts.map((part, v) => weightsOf(new Vector3().fromArray(P, v * 3), part));
index.setArray(new Uint32Array(parted(P, index.getArray(), shares)));
bind(doc, prim, Object.keys(body.bones), (_, v) => shares[v]);
const joints = build(doc, prim, body);
const times = animate(doc, prim, joints, body, MOVES, (2 * Math.PI) / 1.3);
await deliver({ doc, prim, id: 'M33', times, rigged, shadow: SHADOW });
