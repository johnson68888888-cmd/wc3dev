// Finish the models of the factions: skeleton, skin and clips for the fighters, the grip for the weapons, and beside
// each its maps, its reference picture and a row in art/manifest.json. The files are plain glTF that any engine reads.
import { copyFileSync, existsSync, mkdirSync, readFileSync as read, writeFileSync as write } from 'node:fs';
import { join } from 'node:path';
import { Rig } from '../companions/skeleton.mjs';
import { plain } from '../companions/thin.mjs';
import { HELD } from './actor.mjs';
import { ALL, ARMS, BODIES } from './bodies.mjs';
import { clips, MOVES } from './clips.mjs';
import { jointsOf } from './joints.mjs';
import { raw, task, WORK } from './originals.mjs';

const pictures = process.env.PICTURES ?? 'D:/w3cdev-assets/pictures/factions';

function rigged(doc, p, id) {
  const { high } = BODIES[id];
  const rig = new Rig(doc, p, id);
  for (const { name, parent, at } of jointsOf(id))
    if (name === 'Base') rig.hips = at;
    else rig.joint(name, parent, at);
  const palm = MOVES[id]?.palm;
  if (palm) {
    const hand = rig.bones.get('HandR').at;
    rig.joint(
      'Held',
      'HandR',
      hand.map((v, i) => v + palm[i] * high),
    );
  }
  const { names, rows } = JSON.parse(read(join(WORK, `${id}.skin.json`)));
  rig.bind((_x, _y, _z, i) => Object.fromEntries(rows[i].map(([g, w]) => [names[g], w])));
  clips(rig, id, high);
  if (palm) rig.bones.get('Held').node.setRotation(HELD.toArray());
}
function gripped(p, [x, y, z]) {
  const at = p.getAttribute('POSITION');
  const a = at.getArray();
  for (let i = 0; i < a.length; i += 3) {
    a[i] -= x;
    a[i + 1] -= y;
    a[i + 2] -= z;
  }
}
/** The maps stand beside the model as well. */
function maps(mat, dir) {
  const out = [];
  for (const [name, tex] of [
    ['baseColor', mat.getBaseColorTexture()],
    ['metallicRoughness', mat.getMetallicRoughnessTexture()],
    ['normal', mat.getNormalTexture()],
  ]) {
    if (!tex) throw Error(`Missing ${name} in ${dir}`);
    const file = `${name}.${tex.getMimeType().split('/')[1]}`;
    write(join(dir, file), tex.getImage());
    out.push(file);
  }
  return out;
}

const asked = process.argv.slice(2);
const filename = 'art/manifest.json';
const rows = [];
for (const id of asked.length ? asked : Object.keys(ALL)) {
  const doc = await plain.read(join(WORK, `${id}.glb`));
  const p = doc.getRoot().listMeshes()[0].listPrimitives()[0];
  if (id in BODIES) rigged(doc, p, id);
  if (id in ARMS) gripped(p, ARMS[id].grip);
  const dir = `art/factions/${id}`;
  mkdirSync(dir, { recursive: true });
  const picture = join(pictures, `${id}.jpeg`);
  if (existsSync(picture)) copyFileSync(picture, join(dir, 'reference.jpeg'));
  const files = maps(p.getMaterial(), dir);
  const bytes = await plain.writeBinary(doc);
  write(join(dir, 'source.glb'), bytes);
  const root = doc.getRoot();
  rows.push({
    name: `factions-${id}`,
    reference: existsSync(picture) ? 'reference.jpeg' : null,
    task: task(id),
    raw: raw(id),
    settings: 'B8',
    game: null,
    dir,
    maps: files,
    clips: root.listAnimations().map((a) => a.getName()),
    joints: root.listSkins().map((s) => s.listJoints().length),
    format: [],
    triangles: p.getIndices().getCount() / 3,
    bytes: bytes.length,
    gameBytes: 0,
    lodBytes: 0,
    attachment: id in ARMS,
    usedBy: 'native/bastion: tools/factions/bake.mjs',
  });
  console.log(id, rows.at(-1).triangles, bytes.length, rows.at(-1).joints.join());
}
const index = JSON.parse(read(filename));
for (const row of rows) {
  const at = index.assets.findIndex((a) => a.name === row.name);
  if (at < 0) index.assets.push(row);
  else index.assets[at] = row;
}
write(filename, `${JSON.stringify(index, null, 2)}\n`);
