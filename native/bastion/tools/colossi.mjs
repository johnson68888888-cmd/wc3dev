// Time is supplied by the running simulation. Only rig-local poses and weapon sockets are baked here.
import * as T from 'three';
import { finger } from '../../../experiments/godot-siege/attachment.mjs';
import { emit, fine, forms, geom, getModel, sample, texture } from '../../../experiments/godot-siege/baker.mjs';
import { skin } from './skins.mjs';

function clips(m, seq) {
  let poses = 0;
  for (const c of seq) {
    if (!m.animations.some((a) => a.name === c.key)) throw Error(`Missing clip: ${c.key}`);
    c.start = poses;
    c.frames = Math.ceil(c.seconds * (c.hits.length ? 20 : 10)) + 1;
    poses += c.frames;
  }
  function bake(cb) {
    for (const c of seq) sample(m, [c.key], c.frames, (index) => cb(index + c.start));
  }
  return { poses, bake };
}
const mounts = { N01: ['W03', 'Blade'], V12: ['W14', 'Held'] };
async function lord(data, dst) {
  const { id } = data;
  const m = await getModel(`calamity/${id}`);
  const { poses, bake } = clips(m, data.clips);
  data.gear = [];
  emit(id, m.parts[0], fine(m.parts[0], 40000), poses, bake);
  if (geom[id].rows * poses * 2 > 16384) throw Error(`Animation atlas too tall ${id}`);
  skin(`calamity/${id}`, id, dst);
  if (!mounts[id]) return;
  const [prop, bone] = mounts[id];
  const socket = m.scene.getObjectByName(bone);
  const held = (await getModel(`calamity/${prop}`)).parts[0];
  const p = new T.Vector3();
  const q = new T.Quaternion();
  const scale = new T.Vector3();
  const world = new T.Matrix4();
  emit(prop, held, fine(held, 12000), poses, (cb) =>
    bake((frame) => {
      socket.matrixWorld.decompose(p, q, scale);
      world.compose(p, q, scale.setScalar(1)).multiply(held.matrixWorld);
      cb(frame, world);
    }),
  );
  skin(`calamity/${prop}`, prop, dst);
  data.gear.push(prop);
}
async function hammer(dst) {
  const key = 'hammer-guard';
  const rig = await getModel(`canyon/${key}`);
  const animate = (cb) => sample(rig, ['Walk', 'Attack', 'Die', 'Idle'], 20, cb);
  for (const [ext, body, hand] of [
    ['', '', ''],
    ['-mass', 'mass', 'prop'],
    ['-horizon', 'horizon', 'hand'],
  ]) {
    emit(key + ext, rig.parts[0], body ? forms.get(`${key}-${body}`) : null, 80, animate);
    emit(`hammer${ext}`, rig.parts[1], hand ? forms.get(`${key}-${hand}`) : null, 80, animate);
  }
  skin(`canyon/${key}`, key, dst);
  skin(`canyon/${key}`, 'hammer', dst, 1);
}
export async function colossi(actors, dst) {
  for (const row of actors) await lord(row, dst);
  const hand = (await getModel('calamity/K24')).parts[0];
  for (let i = 0; i < 4; i++) emit(`bone${i}`, finger(hand, i), null, 0);
  for (const key of ['thornSpire', 'ramSpike', 'boneSlug']) {
    const rig = await getModel(`calamity/props/${key}`);
    emit(key, rig.parts[0], null, 0);
    texture(`calamity/props/${key}/BaseColor-0.webp`, key, 512);
  }
  texture('ground/graveSod/BaseColor-0.webp', 'graveSod', 512);
  await hammer(dst);
}
