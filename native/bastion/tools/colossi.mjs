// Time is supplied by the running simulation. Only rig-local poses and weapon sockets are baked here.

import * as T from 'three';
import { finger } from '../../../experiments/godot-siege/attachment.mjs';
import { emit, fine, geom, sample, texture } from '../../../experiments/godot-siege/baker.mjs';
import { dressedModel as getModel } from './bind.mjs';
import { clear } from './clearance.mjs';
import { fall } from './fall.mjs';
import { separate } from './limbs.mjs';
import { mend } from './mend.mjs';
import { inRow, poised } from './poise.mjs';
import { SERVANTS, servant } from './retinue.mjs';
import { skin } from './skins.mjs';
import { swing } from './swings.mjs';

/** The rows say which poses a clip has (tools/calamity.mjs). Some replay the poses of another one. */
function clips(m, seq) {
  const own = seq.filter((c) => m.animations.some((a) => a.name === c.key));
  const poses = Math.max(...own.map((c) => c.start + c.frames));
  const told = own.reduce((n, c) => n + c.frames, 0);
  if (told !== poses) throw Error(`Poses missing: ${told} of ${poses}`);
  function bake(cb) {
    for (const c of own) sample(m, [c.key], c.frames, (index) => cb(index + c.start));
  }
  return { poses, bake, own: own.map((c) => ({ ...c, name: c.key })) };
}
/** Bones the shows need to know the place of. `Name.x` and `Name.y` are the directions of its axes. */
const SOCKETS = {
  R01: ['Head', 'Chest', 'WRh', 'HandL', 'ForeL', 'WLb', 'WLc'],
  K24: ['Head', 'FR03', 'FR13', 'FR23', 'FR33', 'FR43', 'FL03', 'FL13', 'FL23', 'FL33', 'FL43'],
  N01: ['Chest', 'Chest.x', 'Chest.y', 'Blade', 'Blade.x', 'Blade.y'],
  N02: ['Chest', 'Chest.x', 'Chest.y', 'Head', 'Head.x', 'Head.y', 'Blade', 'Blade.x', 'Blade.y'],
  V12: ['HandL', 'NailL', 'NailL.x', 'NailL.y', 'HandR', 'NailR', 'NailR.x', 'NailR.y', 'Chest'],
  V13: [
    'HandL',
    'NailL',
    'NailL.x',
    'NailL.y',
    'HandR',
    'NailR',
    'NailR.x',
    'NailR.y',
    'Held',
    'Held.x',
    'Held.y',
    'Chest',
  ],
  M33: ['Mouth', 'Neck', 'Chest', 'Waist', 'Rise2', 'Rise1', 'Belly', 'Tail1', 'Tail3', 'Tail5'],
};
/** Awake the fallen emperor's sword is so many times as thick and as long. */
const BRANDED = [1.18, 1.32, 1.18];
const at = new T.Vector3();
const from = new T.Vector3();
function place(m, name) {
  const [bone, axis] = name.split('.');
  const o = m.scene.getObjectByName(bone);
  if (!axis) return o.getWorldPosition(at).toArray();
  o.getWorldPosition(from);
  return o
    .localToWorld(at.set(+(axis === 'x'), +(axis === 'y'), 0))
    .sub(from)
    .normalize()
    .toArray();
}
/** The eclipsed god's six shadows strike in clips he has none of himself: five poses round each blow. */
const SHADES = [
  ['Reap', 0.6],
  ['Stab', 0.5],
  ['Upcut', 0.52],
  ['Pyre', 0.9],
  ['Whirl', 0.56],
  ['Reap', 1.14],
];
const [POSES, EARLY, GAP] = [5, 0.08, 0.046];
function shades(m, cb) {
  const mixer = new T.AnimationMixer(m.scene);
  for (const [k, [key, hit]] of SHADES.entries()) {
    const action = mixer.clipAction(m.animations.find((c) => c.name === key));
    action.reset().play();
    for (let i = 0; i < POSES; i++) {
      action.time = hit - EARLY + GAP * i;
      mixer.update(0);
      m.scene.updateMatrixWorld(true);
      cb(k * POSES + i);
    }
    action.stop();
  }
}
// The second fist closes ~1.17 m below Blade. Keep the grip and the entire cutting
// edge, taper the trailing spike beyond the fist and carry its engraved normals with it.
export function pommel(part) {
  const { position, normal } = part.geometry.attributes;
  const n = new T.Vector3();
  for (let i = 0; i < position.count; i++) {
    const d = -position.getY(i) - 1.54;
    if (d <= 0) continue;
    const u = Math.min(d / 0.48, 1);
    const t = u * u * (3 - 2 * u);
    const radial = 1 - 0.28 * t;
    const length = d - 0.65 * (0.48 * u ** 3 * (1 - 0.5 * u) + Math.max(0, d - 0.48));
    const x = position.getX(i);
    const z = position.getZ(i);
    position.setXYZ(i, x * radial, -1.54 - length, z * radial);
    const slope = (0.28 * 6 * u * (1 - u)) / 0.48;
    n.fromBufferAttribute(normal, i);
    n.x /= radial;
    n.z /= radial;
    n.y = (n.y - slope * (n.x * x + n.z * z)) / (1 - 0.65 * t);
    n.normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
  }
}

const mounts = { N01: ['W03', 'Blade'], N02: ['W03', 'Blade'], V12: ['W14', 'Held'] };
export async function lord(data, dst) {
  const { id } = data;
  const m = await getModel(`calamity/${id}`);
  const healed = mend(m.parts[0]);
  if (healed) console.log(id, 'mended', healed);
  const { poses, bake: run, own } = clips(m, data.clips);
  m.owner = id;
  const bake = poised(m, own, (cb, bare) => run(bare ? cb : clear(id, m, cb)));
  data.gear = [];
  const names = SOCKETS[id] ?? [];
  const anchors = Array.from({ length: poses });
  const seen = () => names.map((name) => place(m, name));
  const watched = (cb) =>
    bake((frame) => {
      anchors[frame] = seen();
      cb(frame);
    });
  swing(m, id, m.parts[0], fine(m.parts[0], 60000), poses, watched);
  if (id === 'N02')
    emit('N02-shade', m.parts[0], fine(m.parts[0], 9000), SHADES.length * POSES, (cb) =>
      shades(m, (frame) => {
        anchors[poses + frame] = seen();
        cb(frame);
      }),
    );
  if (names.length) Object.assign(geom[id], { sockets: names, anchors });
  if (geom[id].rows * poses > 16384) throw Error(`Animation atlas too tall ${id}`);
  skin(`calamity/${id}`, id, dst);
  if (!mounts[id]) return;
  const [prop, bone] = mounts[id];
  const socket = m.scene.getObjectByName(bone);
  const held = (await getModel(`calamity/${prop}`)).parts[0];
  mend(held);
  if (prop === 'W03') pommel(held);
  const p = new T.Vector3();
  const q = new T.Quaternion();
  const scale = new T.Vector3();
  const world = new T.Matrix4();
  // Two forms hold the same sword, each through its own moves.
  const key = id === 'N02' ? `${prop}-${id}` : prop;
  swing(m, key, held, fine(held, 12000), poses, (cb) =>
    bake((frame) => {
      socket.matrixWorld.decompose(p, q, scale);
      world.compose(p, q, id === 'N02' ? scale.fromArray(BRANDED) : scale.setScalar(1)).multiply(held.matrixWorld);
      cb(frame, world);
    }),
  );
  skin(`calamity/${prop}`, key, dst);
  // The many that he calls hang in nobody's hand.
  if (id === 'N02') emit('W03-still', held, fine(held, 7000), 0);
  data.gear.push(key);
}
export async function hammer(dst) {
  const key = 'hammer-guard';
  const near = await getModel(`canyon/${key}`);
  fall(near, key, 'Die');
  near.owner = key;
  const clips = ['Walk', 'Attack', 'Die', 'Idle'];
  const animate = poised(near, inRow(clips, 20), (cb, bare) =>
    sample(near, clips, 20, bare ? cb : separate(key, near, cb)),
  );
  emit(key, near.parts[0], null, 80, animate);
  emit('hammer', near.parts[1], null, 80, animate);
  skin(`canyon/${key}`, key, dst);
  skin(`canyon/${key}`, 'hammer', dst, 1);
  geom.hammer.glow = 1;
}
export async function colossi(actors, dst) {
  for (const row of actors) await lord(row, dst);
  for (const id of SERVANTS) await servant(id, dst);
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
  // The sword of the waltz, and a coffin with its lid.
  for (const key of ['W15', 'R23', 'C23']) {
    const { parts } = await getModel(`calamity/${key}`);
    emit(key, parts[0], fine(parts[0], key === 'R23' ? 14000 : 7000), 0);
    skin(`calamity/${key}`, key, dst);
  }
}
