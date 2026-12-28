// Bakes the horde camp's fighters, their weapons and what their blows leave behind into an existing pack. Runs with the
// whole bake, or alone from the repository root: node native/bastion/tools/barracks.mjs [U01 …]
import { readFileSync as read, writeFileSync as write } from 'node:fs';
import * as T from 'three';
import { destination, emit, geom, getModel, sample } from '../../../experiments/godot-siege/baker.mjs';
import { CROWD } from './crowd.mjs';
import { skin } from './skins.mjs';

const at = new T.Vector3();
/** The swing and the cast once more after the common four, close enough that a held and sudden blow keeps its shape. */
const CYCLE = ['Walk', 'Attack', 'Death', 'Idle', 'Swing', 'Cast'];
const LENGTHS = [20, 20, 20, 20, 32, 32];
const POSES = LENGTHS.reduce((a, b) => a + b);
const spots = JSON.parse(read('games/bastion3d/src/legion/sockets.json', 'utf8'));

function bake(key, part, m, bones = {}) {
  const anchors = [];
  const names = Object.keys(bones);
  const nodes = names.map((n) => m.scene.getObjectByName(T.PropertyBinding.sanitizeNodeName(bones[n][0])));
  emit(key, part, Uint32Array.from(part.geometry.index.array), POSES, (cb) =>
    sample(m, CYCLE, LENGTHS, (i) => {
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
  if (geom[key].rows * POSES > 16384) throw Error(`Oversize actor atlas ${key}`);
  geom[key].loose = true;
  if (names.length) Object.assign(geom[key], { sockets: names, anchors });
}
/** Weapons the model does not name itself (HOST_WEAPONS of the web's data/legion.ts). */
const WEAPON = { C01: 'W04', F02: 'W03' };
async function fighter(id, dst) {
  const m = await getModel(`legion/${id}`);
  const swing = m.animations.find((c) => c.name === 'Attack').clone();
  swing.name = 'Swing';
  m.animations.push(swing);
  const key = `horde-${id}`;
  bake(key, m.parts[0], m, spots[id].body);
  skin(`legion/${id}`, key, dst);
  const mount = m.scene.userData.equipment;
  if (!mount) return;
  const weapon = mount.id ?? WEAPON[id];
  const held = await getModel(`legion/${weapon}`);
  const grip = new T.Group();
  grip.position.fromArray(mount.offset);
  grip.scale.setScalar(mount.scale);
  grip.add(held.scene);
  m.scene.getObjectByName(mount.grip).add(grip);
  bake(`${key}-weapon0`, held.parts[0], m);
  skin(`legion/${weapon}`, `${key}-weapon0`, dst);
}
/** Those of the crowd carry their burden in the mesh and play the common four clips. */
async function crowd(dst) {
  for (const key of Object.keys(CROWD)) {
    const m = await getModel(`models/${key}`);
    emit(key, m.parts[0], null, 80, (cb) => sample(m, ['Walk', 'Attack', 'Die', 'Idle'], 20, cb));
    skin(`models/${key}`, key, dst);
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
export async function horde(kin, dst) {
  for (const { id } of kin) await fighter(id, dst);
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
  await horde(asked.length ? kin.filter((k) => asked.includes(k.id)) : kin, dst);
  write(`${dst}geometry.json`, JSON.stringify(geom));
}
