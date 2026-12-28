// Bakes the pack yak of the forest depot, which stands there and in the laboratory and never fights: its poses at rest,
// then those of its walk. Alone from the repository root: node native/bastion/tools/yak.mjs
import { readFileSync as read, writeFileSync as write } from 'node:fs';
import { destination, emit, geom, getModel, sample } from '../../../experiments/godot-siege/baker.mjs';
import { THORNWOOD_MODELS } from '../../../games/bastion3d/src/data/thornwood-lab.ts';
import { skin } from './skins.mjs';

export const HERD = 'caravan-yak';
const CLIPS = ['Idle', 'Walk'];
const POSES = [40, 32];
export async function herd(dst) {
  const m = await getModel(`thornwood/${HERD}`);
  const part = m.parts[0];
  const all = POSES[0] + POSES[1];
  emit(HERD, part, Uint32Array.from(part.geometry.index.array), all, (cb) => sample(m, CLIPS, POSES, cb));
  if (geom[HERD].rows * all > 16384) throw Error('Oversize actor atlas');
  const { scale, actor } = THORNWOOD_MODELS.find((a) => a.model === HERD);
  const seconds = CLIPS.map((c) => m.animations.find((a) => a.name === c).duration);
  Object.assign(geom[HERD], { loose: true, gait: { poses: POSES, seconds, scale, stride: actor.stride } });
  skin(`thornwood/${HERD}`, HERD, dst);
}
if (process.argv[1].endsWith('yak.mjs')) {
  const dst = 'native/bastion/out/data/';
  destination(dst);
  Object.assign(geom, JSON.parse(read(`${dst}geometry.json`)));
  await herd(dst);
  write(`${dst}geometry.json`, JSON.stringify(geom));
}
