// Time is supplied by the running simulation. Only rig-local poses and weapon sockets are baked here.
import * as T from 'three';
import { finger } from '../../../experiments/godot-siege/attachment.mjs';
import { emit, fine, forms, geom, getModel, sample, texture } from '../../../experiments/godot-siege/baker.mjs';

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
function relief(id, size) {
  texture(`calamity/${id}/normal.png`, `${id}-n`, size);
  texture(`calamity/${id}/metallicRoughness.jpeg`, `${id}-orm`, size / 2);
}
const mounts = { N01: ['W03', 'Blade'], V12: ['W14', 'Held'] };
async function lord(data) {
  const { id } = data;
  const m = await getModel(`calamity/${id}`);
  const { poses, bake } = clips(m, data.clips);
  data.gear = [];
  emit(id, m.parts[0], fine(m.parts[0], 16000), poses, bake);
  if (geom[id].rows * poses * 2 > 16384) throw Error(`Animation atlas too tall ${id}`);
  texture(`calamity/${id}/baseColor.jpeg`, id, 1536);
  relief(id, 1536);
  if (!mounts[id]) return;
  const [prop, bone] = mounts[id];
  const socket = m.scene.getObjectByName(bone);
  const held = (await getModel(`calamity/${prop}`)).parts[0];
  const p = new T.Vector3();
  const q = new T.Quaternion();
  const scale = new T.Vector3();
  const world = new T.Matrix4();
  emit(prop, held, fine(held, 4500), poses, (cb) =>
    bake((frame) => {
      socket.matrixWorld.decompose(p, q, scale);
      world.compose(p, q, scale.setScalar(1)).multiply(held.matrixWorld);
      cb(frame, world);
    }),
  );
  texture(`calamity/${prop}/baseColor.jpeg`, prop, 768);
  relief(prop, 768);
  data.gear.push(prop);
}
async function hammer() {
  const key = 'hammer-guard';
  const rig = await getModel(`canyon/${key}`);
  const animate = (cb) => sample(rig, ['Walk', 'Attack', 'Die', 'Idle'], 20, cb);
  for (const [ext, body, hand] of [
    ['', '', ''],
    ['-mass', 'mass', 'prop'],
    ['-horizon', 'horizon', 'hand'],
  ]) {
    emit(key + ext, rig.parts[0], body ? forms.get(`${key}-${body}`) : fine(rig.parts[0], 4500), 80, animate);
    emit(`hammer${ext}`, rig.parts[1], hand ? forms.get(`${key}-${hand}`) : fine(rig.parts[1], 1500), 80, animate);
  }
  texture('units/hammer-guard/color-1.jpeg', key, 768);
  texture('units/hammer-guard/color-6.png', 'hammer', 512);
}
export async function colossi(actors) {
  for (const row of actors) await lord(row);
  const hand = (await getModel('calamity/K24')).parts[0];
  for (let i = 0; i < 4; i++) emit(`bone${i}`, finger(hand, i), null, 0);
  for (const key of ['thornSpire', 'ramSpike', 'boneSlug']) {
    const rig = await getModel(`calamity/props/${key}`);
    emit(key, rig.parts[0], null, 0);
    texture(`calamity/props/${key}/BaseColor-0.webp`, key, 512);
  }
  texture('ground/graveSod/BaseColor-0.webp', 'graveSod', 512);
  await hammer();
}
