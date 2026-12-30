// Bakes the horde camp's fighters, their weapons and what their blows leave behind into an existing pack. Runs with the
// whole bake, or alone from the repository root: node native/bastion/tools/barracks.mjs [U01 …]
import { readFileSync as read, writeFileSync as write } from 'node:fs';
import * as T from 'three';
import { destination, emit, geom, sample } from '../../../experiments/godot-siege/baker.mjs';
import { dressedModel as getModel } from './bind.mjs';
import { bracer } from './bracer.mjs';
import { clear } from './clearance.mjs';
import { CROWD } from './crowd.mjs';
import { binding } from './executioner.mjs';
import { fall } from './fall.mjs';
import * as father from './father.mjs';
import * as helpers from './helpers.mjs';
import * as king from './king.mjs';
import { kneel } from './kneel.mjs';
import { LORDS, postures } from './lords.mjs';
import { mended } from './mend.mjs';
import { embroider, eye, thread } from './needle.mjs';
import { inRow, poised } from './poise.mjs';
import { giant } from './ram.mjs';
import { shoulders } from './shoulders.mjs';
import { skin } from './skins.mjs';
import { swing } from './swings.mjs';
import { maps, soldier, troop } from './wardrobe.mjs';

const at = new T.Vector3();
/** The swing and the cast once more after the common four, close enough that a held and sudden blow keeps its shape. */
const CYCLE = ['Walk', 'Attack', 'Death', 'Idle', 'Swing', 'Cast'];
const LENGTHS = [20, 20, 20, 20, 32, 32];
const spots = JSON.parse(read('games/bastion3d/src/legion/sockets.json', 'utf8'));

/** The poses of a leader: the common clips, his own great move at even moments of its seconds, and his bent joints. */
function* lordly(m, kin, own) {
  const mixer = new T.AnimationMixer(m.scene);
  const [swing, cast, finale] = kin.frames;
  const names = [...CYCLE, ...(finale ? ['Finale'] : [])];
  let frame = 0;
  for (const [k, n] of [20, 20, 20, 20, swing, cast, finale].slice(0, names.length).entries()) {
    const name = names[k];
    const clip = m.animations.find((c) => c.name === name) ?? m.animations.find((c) => c.name === 'Cast');
    const action = mixer.clipAction(clip).setLoop(T.LoopOnce, 1);
    action.clampWhenFinished = true;
    action.reset().play();
    const great = name === 'Finale' && clip.name === 'Cast';
    const long = great ? own.great.duration : clip.duration;
    for (let i = 0; i < n; i++) {
      const t = (long * i) / (n - 1);
      action.time = Math.min(great ? own.held(t) : t, clip.duration * 0.999999);
      mixer.update(0);
      own.dress(name, t);
      m.scene.updateMatrixWorld(true);
      yield frame++;
      own.undo();
    }
    action.stop();
  }
}
function bake(key, part, m, bones = {}, lord, [clips, lengths] = [CYCLE, LENGTHS]) {
  const anchors = [];
  const poses = (lord ? [80, ...lord.kin.frames] : lengths).reduce((a, b) => a + b);
  const move = (capture, bare) => {
    const cb = bare ? capture : clear(m.owner, m, capture);
    if (lord?.clips) {
      for (const i of lord.clips(m)) cb(i);
      return;
    }
    if (!lord) return sample(m, clips, lengths, cb);
    for (const i of lordly(m, lord.kin, lord.own)) cb(i);
  };
  const row = lord
    ? inRow([...CYCLE.slice(0, 4), 'Swing', 'Cast', 'Finale'], [20, 20, 20, 20, ...lord.kin.frames])
    : inRow(clips, lengths);
  const show = poised(m, lord ? row.slice(0, 4 + lord.kin.frames.length) : row, move);
  const play = (capture) => show(embroider(m, capture));
  const names = Object.keys(bones);
  const nodes = names.map((n) => m.scene.getObjectByName(T.PropertyBinding.sanitizeNodeName(bones[n][0])));
  swing(m, key, part, Uint32Array.from(part.geometry.index.array), poses, (cb) =>
    play((i) => {
      m.claw?.(i);
      if (names.length)
        anchors.push(
          names.map((n, k) =>
            nodes[k]
              .localToWorld(at.fromArray(bones[n].slice(1)))
              .toArray()
              .map((v) => +v.toFixed(5)),
          ),
        );
      cb(i);
    }),
  );
  if (geom[key].rows * poses > 16384) throw Error(`Oversize actor atlas ${key}`);
  geom[key].loose = true;
  if (names.length) Object.assign(geom[key], { sockets: names, anchors });
}
/** Weapons the model does not name itself (HOST_WEAPONS of the web's data/legion.ts). */
const WEAPON = { C01: 'W04', F02: 'W03' };
/** Their own death leaves them propped on a foot or on the hem of a dress. */
const STIFF = ['U02', 'U05'];
export async function mourner(dst) {
  const { m, files } = await soldier('horde-hero');
  kneel(m);
  const key = `horde-${father.ID}`;
  m.owner = key;
  bake(key, m.parts[0], m, father.points(m.scene), null, [father.CLIPS, [20, 20, 20, 20, ...father.FRAMES]]);
  maps(key, files, dst, 2048);
  father.shapes(emit);
}
async function fighter(kin, dst, tracks) {
  const { id } = kin;
  if (id === father.ID) return mourner(dst);
  if (id === king.ID) {
    const m = await getModel(`models/${king.ART}`);
    m.owner = king.ART;
    shoulders(m.parts[0]);
    mended(id, m);
    // His paint and its light are those of every other unit (art.mjs).
    const { skin: paint, glow } = geom[king.ART];
    bake(king.ART, m.parts[0], m, king.POINTS, { kin, clips: king.poses });
    return Object.assign(geom[king.ART], { skin: paint, glow });
  }
  if (helpers.HELPERS.includes(id)) return helpers.bake(kin, dst);
  const m = await getModel(`legion/${id}`);
  m.owner = `horde-${id}`;
  mended(id, m);
  if (id === 'C01') m.claw = bracer(m.parts[0]);
  if (id === 'U05') m.openPalm = thread(m.parts[0]);
  if (STIFF.includes(id)) {
    m.animations.splice(0, Number.POSITIVE_INFINITY, ...m.animations.filter((c) => c.name !== 'Death'));
    fall(m, id);
  }
  const swing = m.animations.find((c) => c.name === 'Attack').clone();
  swing.name = 'Swing';
  m.animations.push(swing);
  const key = `horde-${id}`;
  const lord = LORDS.includes(id) && {
    kin,
    own: await postures(id, m, tracks.find((u) => u.id === id).moves),
  };
  // The hands and the weapon too: his great move has no list of paths.
  const tips = lord ? ['Focus', 'FocusL', 'FocusR', 'Edge', 'MaceGrip'].filter((n) => m.scene.getObjectByName(n)) : [];
  bake(key, m.parts[0], m, { ...spots[id].body, ...Object.fromEntries(tips.map((n) => [n, [n, 0, 0, 0]])) }, lord);
  skin(`legion/${id}`, key, dst);
  const plain = { grip: 'MaceGrip', offset: [0, 0.118, 0], scale: 0.54 };
  const mount = m.scene.userData.equipment ?? (id === 'F02' && plain);
  if (mount) await arm(id, key, m, mount, dst, lord);
  if (lord) await lord.own.close();
}
async function arm(id, key, m, mount, dst, lord) {
  const weapon = mount.id ?? WEAPON[id];
  const held = await getModel(`legion/${weapon}`);
  const grip = new T.Group();
  grip.position.fromArray(mount.offset);
  grip.scale.setScalar(mount.scale);
  mended(weapon, held);
  if (id === 'E02') binding(held.parts[0], mount);
  if (id === 'U05') eye(held.parts[0], mount);
  grip.add(held.scene);
  m.scene.getObjectByName(mount.grip).add(grip);
  bake(`${key}-weapon0`, held.parts[0], m, {}, lord);
  skin(`legion/${weapon}`, `${key}-weapon0`, dst);
}
/** The crowd shares its four basic clips. The beam is braced with both hands. */
async function crowd(dst) {
  for (const key of Object.keys(CROWD)) {
    if (key === 'ram') await giant(dst);
    else await troop(key, dst);
  }
}
/** One unit long and with its middle at the origin, as the web game throws them; a lump of bile is a thickened clot. */
async function piece(file, key, thick, dst) {
  const m = await getModel(`spoils/${file}`);
  const box = new T.Box3().setFromObject(m.scene);
  const size = box.getSize(new T.Vector3());
  const k = 1 / Math.max(size.x, size.y, size.z);
  const mid = box.getCenter(at).negate();
  m.parts[0].matrixWorld
    .premultiply(new T.Matrix4().makeTranslation(mid.x, mid.y, mid.z))
    .premultiply(new T.Matrix4().makeScale(k, k * thick, k));
  emit(key, m.parts[0], null, 0);
  skin(`spoils/${file}`, key, dst);
}
export async function horde(kin, dst, whole = true) {
  const tracks = JSON.parse(read('games/bastion3d/src/data/legion-tracks.json', 'utf8'));
  for (const k of kin) await fighter(k, dst, tracks);
  if (!whole) return;
  await crowd(dst);
  await piece('venom-clot', 'horde-clot', 3.6, dst);
  await piece('oak-bark-splinter', 'horde-bark', 1, dst);
}
if (process.argv[1].endsWith('barracks.mjs')) {
  const dst = 'native/bastion/out/data/';
  const rules = read('native/bastion/data/core/rules.jsonl', 'utf8').trim().split('\n').map(JSON.parse);
  const { kin } = rules.find((r) => r.key === 'core:legion').value;
  const asked = process.argv.slice(2);
  destination(dst);
  Object.assign(geom, JSON.parse(read(`${dst}geometry.json`)));
  await horde(asked.length ? kin.filter((k) => asked.includes(k.id)) : kin, dst, !asked.length);
  write(`${dst}geometry.json`, JSON.stringify(geom));
}
