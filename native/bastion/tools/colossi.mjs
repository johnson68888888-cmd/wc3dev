// Time is supplied by the running simulation. Only rig-local poses and weapon sockets are baked here.
import * as T from 'three';
import { finger } from '../../../experiments/godot-siege/attachment.mjs';
import { emit, fine, forms, geom, getModel, sample, texture } from '../../../experiments/godot-siege/baker.mjs';
import { skin } from './skins.mjs';

/** The rows say which poses a clip has (tools/calamity.mjs). Some replay the poses of another one. */
function clips(m, seq) {
  const own = seq.filter((c) => m.animations.some((a) => a.name === c.key));
  const poses = Math.max(...own.map((c) => c.start + c.frames));
  const told = own.reduce((n, c) => n + c.frames, 0);
  if (told !== poses) throw Error(`Poses missing: ${told} of ${poses}`);
  function bake(cb) {
    for (const c of own) sample(m, [c.key], c.frames, (index) => cb(index + c.start));
  }
  return { poses, bake };
}
/** Bones the shows need to know the place of. */
const SOCKETS = {
  R01: ['Head', 'Chest', 'WRh', 'HandL', 'ForeL', 'WLb', 'WLc'],
  K24: ['Head', 'FR03', 'FR13', 'FR23', 'FR33', 'FR43', 'FL03', 'FL13', 'FL23', 'FL33', 'FL43'],
  M33: ['Mouth', 'Neck', 'Chest', 'Waist', 'Rise2', 'Rise1', 'Belly', 'Tail1', 'Tail3', 'Tail5'],
};
const mounts = { N01: ['W03', 'Blade'], N02: ['W03', 'Blade'], V12: ['W14', 'Held'] };
export async function lord(data, dst) {
  const { id } = data;
  const m = await getModel(`calamity/${id}`);
  const { poses, bake } = clips(m, data.clips);
  data.gear = [];
  const names = SOCKETS[id] ?? [];
  const bones = names.map((name) => m.scene.getObjectByName(name));
  const anchors = Array.from({ length: poses });
  const at = new T.Vector3();
  const watched = (cb) =>
    bake((frame) => {
      anchors[frame] = bones.map((b) => b.getWorldPosition(at).toArray());
      cb(frame);
    });
  emit(id, m.parts[0], fine(m.parts[0], 40000), poses, watched);
  if (names.length) Object.assign(geom[id], { sockets: names, anchors });
  if (geom[id].rows * poses > 16384) throw Error(`Animation atlas too tall ${id}`);
  skin(`calamity/${id}`, id, dst);
  if (!mounts[id]) return;
  const [prop, bone] = mounts[id];
  const socket = m.scene.getObjectByName(bone);
  const held = (await getModel(`calamity/${prop}`)).parts[0];
  const p = new T.Vector3();
  const q = new T.Quaternion();
  const scale = new T.Vector3();
  const world = new T.Matrix4();
  // Two forms hold the same sword, each through its own moves.
  const key = id === 'N02' ? `${prop}-${id}` : prop;
  emit(key, held, fine(held, 12000), poses, (cb) =>
    bake((frame) => {
      socket.matrixWorld.decompose(p, q, scale);
      world.compose(p, q, scale.setScalar(1)).multiply(held.matrixWorld);
      cb(frame, world);
    }),
  );
  skin(`calamity/${prop}`, key, dst);
  data.gear.push(key);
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
  await props(dst);
  texture('ground/graveSod/BaseColor-0.webp', 'graveSod', 512);
  await hammer(dst);
}
export async function props(dst) {
  for (const key of ['thornSpire', 'ramSpike', 'boneSlug', 'shedPlate', 'bloodBat', 'bloodLance', 'rosePetal']) {
    const rig = await getModel(`calamity/props/${key}`);
    emit(key, rig.parts[0], null, 0);
    texture(`calamity/props/${key}/BaseColor-0.webp`, key, 512);
  }
}
