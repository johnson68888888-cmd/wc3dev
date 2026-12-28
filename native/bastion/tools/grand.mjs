// What the master of the arcane court calls up: her lion with its two moves, the castle of the last chapter, and the
// pictures of her cards and pages. Runs with the whole bake, or alone from the repository root:
// node native/bastion/tools/grand.mjs
import { readFileSync as read, writeFileSync as write } from 'node:fs';
import * as T from 'three';
import { destination, emit, fine, geom, getModel, sample } from '../../../experiments/godot-siege/baker.mjs';
import { clipOf } from '../../../games/bastion3d/src/data/arcane.ts';
import { skin } from './skins.mjs';

const RATE = 20;
const POINTS = ['PawR', 'PawL', 'PadR', 'PadL', 'Jaw'];
const at = new T.Vector3();
async function beast(dst) {
  const m = await getModel('arcane/BEAST');
  const clips = ['Pounce', 'Reign'];
  const poses = clips.map((c) => Math.round(clipOf('BEAST', c).seconds * RATE) + 1);
  const bones = POINTS.map((name) => m.scene.getObjectByName(name));
  const anchors = [];
  emit('BEAST', m.parts[0], fine(m.parts[0], 34000), poses[0] + poses[1], (cb) =>
    sample(m, clips, poses, (i) => {
      anchors.push(bones.map((b) => b.getWorldPosition(at).toArray()));
      cb(i);
    }),
  );
  Object.assign(geom.BEAST, { sockets: POINTS, anchors });
  skin('arcane/BEAST', 'BEAST', dst);
}
/** One metre tall, its foot at 0. */
async function castle(dst) {
  const { parts } = await getModel('arcane/CASTLE');
  const box = new T.Box3().setFromObject(parts[0]);
  const k = 1 / (box.max.y - box.min.y);
  const shift = new T.Matrix4().makeTranslation(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
  parts[0].matrixWorld.premultiply(shift).premultiply(new T.Matrix4().makeScale(k, k, k));
  emit('CASTLE', parts[0], fine(parts[0], 60000), 0);
  skin('arcane/CASTLE', 'CASTLE', dst);
}
export async function grand(dst) {
  await beast(dst);
  await castle(dst);
  for (const key of ['DECK', 'FOLIO']) {
    const { parts } = await getModel(`arcane/${key}`);
    emit(key, parts[0], fine(parts[0], 2), 0);
    skin(`arcane/${key}`, key, dst);
  }
}
if (process.argv[1].endsWith('grand.mjs')) {
  const dst = 'native/bastion/out/data/';
  destination(dst);
  Object.assign(geom, JSON.parse(read(`${dst}geometry.json`)));
  await grand(dst);
  write(`${dst}geometry.json`, JSON.stringify(geom));
}
