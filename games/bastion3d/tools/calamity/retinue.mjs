// Brings the widow's retinue into the game, each with his skeleton and every motion.
// Usage (GLTF_TOOLS and KTX_CLI set): node tools/calamity/retinue.mjs <delivery> <rigged folder> [ID ...]
import path from 'node:path';
import { req } from '../characters/deps.mjs';
import { io } from '../pack-kit.mjs';
import { deliver } from './clips.mjs';
import { reduce } from './kit.mjs';
import { between } from './play.mjs';
import { RETINUE } from './retinue-keys.mjs';
import { MEN } from './retinue-men.mjs';
import { REST, Retainer, retinueShares } from './retinue-rig.mjs';
import { animate, bind, build } from './skin-bake.mjs';

const { dequantize } = req('@gltf-transform/functions');
const baking = process.argv[1]?.endsWith('retinue.mjs');
const [delivery, rigged, ...only] = baking ? process.argv.slice(2) : [];
/** Metres to the art's unit. */
const SIZE = 7;
const TRIANGLES = 22000;
const SHADOW = 4000;
const ROUND = (2 * Math.PI) / 1.6;
const attrs = { POSITION: 3, NORMAL: 3, TEXCOORD_0: 2 };
export function movesOf(id) {
  return Object.entries(RETINUE[id]).map(([name, { seconds, rows, loop, stride, hits }]) => {
    const whole = rows.map(([t, pose, how]) => [t, { ...REST, ...pose }, how]);
    if (loop) whole.push([seconds, whole[0][1]]);
    const at = (t) => between(whole, t);
    return { name, seconds, at, loop, ...(stride && { stride: stride * SIZE }), ...(hits && { hits, point: 'Held' }) };
  });
}
for (const man of delivery ? Object.values(MEN) : []) {
  const { id, ahead, floor } = man;
  if (only.length && !only.includes(id)) continue;
  const doc = await io.read(path.join(delivery, `models/${id}-retinue/source.glb`));
  await doc.transform(dequantize());
  const prim = doc.getRoot().listMeshes()[0].listPrimitives()[0];
  reduce(doc, prim, TRIANGLES, attrs);
  const place = prim.getAttribute('POSITION');
  place.setArray(Float32Array.from(place.getArray(), (v, i) => (i % 3 ? v : v - ahead)));
  const body = Object.assign(new Retainer(man), { id, size: SIZE, floor });
  bind(doc, prim, Object.keys(body.bones), (p) => retinueShares(man, p));
  const joints = build(doc, prim, body);
  const times = animate(doc, prim, joints, body, movesOf(id), ROUND);
  await deliver({ doc, prim, id, times, rigged, shadow: SHADOW });
}
