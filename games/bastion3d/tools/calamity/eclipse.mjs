// Brings both forms of the fallen emperor into the game, each with his skeleton and every motion.
// Usage (GLTF_TOOLS and KTX_CLI set): node tools/calamity/eclipse.mjs <delivery> <rigged folder> [ID ...]
import path from 'node:path';
import { Vector3 } from 'three';
import { req } from '../characters/deps.mjs';
import { io } from '../pack-kit.mjs';
import { deliver } from './clips.mjs';
import { FORMS } from './eclipse-bones.mjs';
import { BLOWS } from './eclipse-keys.mjs';
import { MOVES, ROUND, SIZE } from './eclipse-moves.mjs';
import { FallenEmperor } from './eclipse-rig.mjs';
import { Skinning } from './eclipse-skin.mjs';
import { SUN_BLOWS } from './eclipse-sun-keys.mjs';
import { reduce } from './kit.mjs';
import { animate, bind, build } from './skin-bake.mjs';

const { dequantize } = req('@gltf-transform/functions');
const [delivery, rigged, ...only] = process.argv.slice(2);
const TRIANGLES = 110000;
const SHADOW = 14000;
const attrs = { POSITION: 3, NORMAL: 3, TEXCOORD_0: 2 };
/** In the art some wings are grown together with the limbs in front of them; those few triangles would be drawn out. */
function part(doc, prim, main) {
  const wing = (v) => /^W[RL]\d/.test(main[v]);
  const limb = (v) => /^(Upper|Fore|Hand|Thigh|Shin|Foot)/.test(main[v]);
  const old = prim.getIndices().getArray();
  const kept = [];
  for (let i = 0; i < old.length; i += 3) {
    const three = [old[i], old[i + 1], old[i + 2]];
    if (!(three.some(wing) && three.some(limb))) kept.push(...three);
  }
  const buffer = doc.getRoot().listBuffers()[0];
  prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(Uint32Array.from(kept)).setBuffer(buffer));
  console.log('parted', (old.length - kept.length) / 3, 'triangles');
}
/** What the other form fights with. */
const FOREIGN = { N01: SUN_BLOWS, N02: BLOWS };
for (const form of Object.values(FORMS)) {
  const { id, ahead, floor } = form;
  if (only.length && !only.includes(id)) continue;
  const doc = await io.read(path.join(delivery, `models/${id}-eclipse/source.glb`));
  await doc.transform(dequantize());
  const prim = doc.getRoot().listMeshes()[0].listPrimitives()[0];
  reduce(doc, prim, TRIANGLES, attrs);
  const place = prim.getAttribute('POSITION');
  place.setArray(Float32Array.from(place.getArray(), (v, i) => (i % 3 ? v : v - ahead)));
  const body = Object.assign(new FallenEmperor(form), { id, size: SIZE, floor });
  const skin = new Skinning(form, place.getArray(), prim.getIndices().getArray());
  const at = new Vector3();
  const main = Array.from({ length: place.getCount() }, (_, v) => {
    const own = Object.entries(skin.of(at.fromArray(place.getArray(), v * 3).clone(), v));
    return own.reduce((a, b) => (b[1] > a[1] ? b : a))[0];
  });
  part(doc, prim, main);
  bind(doc, prim, Object.keys(body.bones), (p, v) => skin.of(p, v));
  const joints = build(doc, prim, body);
  const own = MOVES.filter(({ name }) => !(name in FOREIGN[id]));
  const times = animate(doc, prim, joints, body, own, ROUND);
  await deliver({ doc, prim, id, times, rigged, shadow: SHADOW });
}
