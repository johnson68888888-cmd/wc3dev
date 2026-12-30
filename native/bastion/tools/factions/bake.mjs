// Bakes what art/factions holds for the game: the fighters as poses with their weapons, the buildings as exhibits that
// stand by themselves (factions.json, the shape of props.json). tools/stage.mjs runs it when something is newer than
// its results; alone from the repository root: node native/bastion/tools/factions/bake.mjs [sky-sentry …]
import { existsSync, readFileSync as read, statSync, writeFileSync as write } from 'node:fs';
import * as T from 'three';
import { destination, geom, parse, sample } from '../../../../experiments/godot-siege/baker.mjs';
import { wrong } from '../gait-check.mjs';
import { flatten, save } from '../mesh-file.mjs';
import { visibility } from '../prop-shade.mjs';
import { distant, expanded, tangentFrame } from '../surfaces.mjs';
import { swing } from '../swings.mjs';
import { ARMS, BODIES, HOUSES, STAFF } from './bodies.mjs';
import { MOVES } from './clips.mjs';

const DST = 'native/bastion/out/data/';
const CYCLE = ['Walk', 'Attack', 'Death', 'Idle'];
const POSES = 20;
/** The step of the attack in which the blow lands (src/strike.rs contact()). */
const CONTACT = POSES + Math.round(0.55 * (POSES - 1));
/** Roughness: its scale, what metal takes from it, the least there is. Metal: its scale. As in tools/skins.mjs. */
const FINISH = { sky: [1.16, 0.19, 0.38, 0.94], arcane: [1.17, 0.18, 0.38, 0.95], calamity: [1.13, 0.15, 0.38, 0.94] };
const lights = (by, edge, gate, light) => ({ by, edge, gate, light });
const COLD = lights([-1.1, 0, 1, 0], [0.16, 0.42, -2, -1], [0, 0, 0], [0.75, 1.1]);
const VIOLET = lights([0, -1.45, 1, 0], [0.2, 0.41, -2, -1], [0, 0, 0], [1.1, 0.3]);
const AMBER = lights([1, 0, -1.2, 0], [0.42, 0.72, 0.5, 0.85], [1, 0, 0], [0.6, 0.9]);
const EMBER = lights([1, -1.5, 0, 0], [0.3, 0.55, 0.45, 0.8], [1, 0, 0], [1, 0.3]);
const SHINE = {
  'sky-sentry': COLD,
  'sky-marksman': COLD,
  'sky-gun': COLD,
  'sky-mace': COLD,
  'arcane-sentinel': VIOLET,
  'arcane-staff': AMBER,
  'calamity-husk': EMBER,
};
/** What glows on a building, in the numbers of client/colony/good.gdshader. */
const GLOW = { sky: 1, arcane: 6, 'calamity-spire': 3, 'calamity-sorrow-well': 6 };
const source = (id) => (id === 'arcane-staff' ? `art/${STAFF.url}/source.glb` : `art/factions/${id}/source.glb`);
const load = async (id) => parse(read(source(id)));

function dress(key) {
  geom[key].skin = { finish: FINISH[key.split('-')[0]], relief: true };
  if (SHINE[key]) geom[key].skin.shine = SHINE[key];
}
/** Loops that jerk, jump where they close, or walk with the arm and the leg of one side are not baked. */
function watched(id, m, cb) {
  const bones = m.parts[0].skeleton.bones;
  const places = [];
  return {
    each: (i) => {
      places[i] = bones.map((b) => new T.Vector3().setFromMatrixPosition(b.matrixWorld).toArray());
      cb(i);
    },
    done: () => {
      for (const [k, name] of CYCLE.entries()) {
        if (!/Walk|Idle/.test(name)) continue;
        const own = places.slice(k * POSES, (k + 1) * POSES);
        const fault = wrong(
          name,
          bones.map((b) => b.name),
          own,
        );
        if (fault) throw Error(`${id}: ${name} ${fault}`);
      }
    },
  };
}
async function fighter(id) {
  const m = await load(id);
  const all = CYCLE.length * POSES;
  swing(m, id, m.parts[0], undefined, all, (cb) => {
    const { each, done } = watched(id, m, cb);
    sample(m, CYCLE, POSES, each);
    done();
  });
  dress(id);
  const arm = MOVES[id]?.arm;
  if (!arm) return;
  const held = (await load(arm)).parts[0];
  const socket = m.scene.getObjectByName('Held');
  const grip = arm === 'arcane-staff' ? STAFF.grip : [0, 0, 0];
  const place = new T.Matrix4().makeTranslation(...grip.map((v) => -v)).multiply(held.matrixWorld);
  const box = new T.Box3().setFromBufferAttribute(held.geometry.attributes.position).applyMatrix4(place);
  // Where the shot leaves: the muzzle of the gun, the head of a staff. For src/view/release.rs.
  const end = new T.Vector3(0, arm === 'sky-gun' ? 0.19 : box.max.y - 0.12, arm === 'sky-gun' ? box.max.z : 0);
  const world = new T.Matrix4();
  swing(m, arm, held, undefined, all, (cb) =>
    sample(m, CYCLE, POSES, (i) => {
      cb(i, world.copy(socket.matrixWorld).multiply(place));
      if (i === CONTACT)
        console.log(
          arm,
          'end',
          end
            .clone()
            .applyMatrix4(socket.matrixWorld)
            .toArray()
            .map((v) => +v.toFixed(3)),
        );
    }),
  );
  geom[arm].loose = true;
  dress(arm);
}
async function house(id) {
  const [part] = (await load(id)).parts;
  expanded(part.geometry);
  const shade = visibility(part.geometry, part.geometry.index.array).map((ao) => 0.45 + 0.55 * ao);
  part.geometry.setAttribute('color', new T.BufferAttribute(shade, 1));
  tangentFrame(part.geometry);
  const near = Uint32Array.from(part.geometry.index.array);
  const far = distant(part.geometry, Math.round(near.length / 3 / 6));
  const glow = GLOW[id] ?? GLOW[id.split('-')[0]];
  const row = { ...save(DST, id, flatten(part, new T.Matrix4()), near, far), paint: id, glow, relief: true };
  console.log(id, near.length / 3, far.length / 3);
  return { meshes: [row], prop: { name: HOUSES[id].name, parts: [{ mesh: id, x: 0, y: 0, z: 0, yaw: 0 }] } };
}
export async function bake(asked) {
  const last = destination(DST);
  Object.assign(geom, JSON.parse(read(`${DST}geometry.json`)));
  for (const id of asked.filter((k) => k in BODIES)) await fighter(id);
  write(`${DST}geometry.json`, JSON.stringify(geom));
  const file = `${DST}factions.json`;
  const goods = existsSync(file) ? JSON.parse(read(file)) : { meshes: {}, props: {} };
  for (const id of asked.filter((k) => k in HOUSES)) {
    const { meshes, prop } = await house(id);
    goods.meshes[id] = meshes;
    goods.props[id] = prop;
  }
  write(file, JSON.stringify(goods));
  destination(last);
}
const time = (file) => statSync(file, { throwIfNoEntry: false })?.mtimeMs ?? 0;
/** Bakes whatever is older than its source or than these tools. */
export async function refresh() {
  const tools = Math.max(...['bake', 'bodies'].map((k) => time(`native/bastion/tools/factions/${k}.mjs`)));
  const table = JSON.parse(read(`${DST}geometry.json`));
  const stale = (id, made) => time(made) < Math.max(tools, time(source(id)));
  const old = [
    ...Object.keys(BODIES).filter((id) => {
      const all = [id, MOVES[id]?.arm].filter(Boolean);
      return all.some((k) => !table[k] || stale(k, `${DST}${id}.vat`));
    }),
    ...Object.keys(HOUSES).filter((id) => stale(id, `${DST}${id}.bin`)),
  ];
  if (old.length) await bake(old);
}
/** The pictures of all of it, for tools/pigment.mjs: [key, file, side]. */
export function pictures() {
  const out = [];
  const maps = [
    ['', 'baseColor'],
    ['-n', 'normal'],
    ['-orm', 'metallicRoughness'],
  ];
  for (const key of [...Object.keys({ ...BODIES, ...HOUSES, ...ARMS }), 'arcane-staff'])
    for (const [tail, name] of maps) {
      const from = source(key).replace('source.glb', name);
      const file = ['.png', '.jpeg', '.jpg'].map((e) => from + e).find(existsSync);
      if (!file) throw Error(`No ${name} of ${key}`);
      const small = key in ARMS || key === 'arcane-staff';
      out.push([key + tail, file, small || (tail === '-orm' && key in BODIES) ? 1024 : 2048]);
    }
  return out;
}
if (import.meta.main)
  await bake(process.argv.length > 2 ? process.argv.slice(2) : Object.keys({ ...BODIES, ...HOUSES }));
