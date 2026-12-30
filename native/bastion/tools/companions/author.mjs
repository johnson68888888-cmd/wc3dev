// Register the owned Tripo source, fit the rest axes and export a portable skeleton, PBR maps and baked actions.
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync as read, writeFileSync as write } from 'node:fs';
import { join } from 'node:path';
import { BufferAttribute, BufferGeometry } from 'three';
import { req } from '../../../../games/bastion3d/tools/characters/deps.mjs';
import { tangentFrame } from '../surfaces.mjs';
import { align } from './align.mjs';
import { drawBow } from './artillery.mjs';
import { python } from './coil.mjs';
import { forms } from './forms.mjs';
import { beast } from './prides.mjs';
import { Rig } from './skeleton.mjs';
import { humanoid } from './titans.mjs';
import { dragon, flyer } from './wings.mjs';

// Store a tangent basis for the original maps even in engines without runtime tangent generation.
function relief(doc, p) {
  const g = new BufferGeometry();
  for (const [key, name] of [
    ['POSITION', 'position'],
    ['NORMAL', 'normal'],
    ['TEXCOORD_0', 'uv'],
  ]) {
    const input = p.getAttribute(key);
    const data = new BufferAttribute(input.getArray(), input.getElementSize());
    g.setAttribute(name, data);
  }
  g.setIndex(new BufferAttribute(p.getIndices().getArray(), 1));
  g.normalizeNormals();
  const array = tangentFrame(g).attributes.tangent.array;
  const buf = doc.getRoot().listBuffers()[0];
  const attribute = doc.createAccessor().setType('VEC4').setArray(array).setBuffer(buf);
  p.setAttribute('TANGENT', attribute);
}

const root = process.env.ORIGINALS;
const io = new (req('@gltf-transform/core').NodeIO)();
const filename = 'art/manifest.json';
const index = JSON.parse(read(filename));
const riggers = { man: humanoid, beast, bird: flyer, dragon, python };
const keys = process.argv.slice(2);
for (const key of keys.length ? keys : Object.keys(forms)) {
  const [skill, type] = forms[key];
  const dir = `art/rites/${key}`;
  mkdirSync(dir, { recursive: true });
  const data = JSON.parse(read(join(root, `${key}.json`)));
  const task = data.task.task_id;
  const source = join(root, `${key}.glb`);
  const stats = JSON.parse(read(join(root, 'posed', key, 'stats.json')));
  const raw = {
    file: `${key}.glb`,
    path: `tripo/${task}/${key}.glb`,
    triangles: stats.source,
    bytes: stats.bytes,
    sha256: createHash('sha256').update(read(source)).digest('hex'),
  };
  mkdirSync(join(root, '..', 'tripo', task), { recursive: true });
  copyFileSync(source, join(root, '..', raw.path));
  const doc = await io.read(join(root, 'posed', key, 'plain.glb'));
  const model = doc.getRoot();
  const p = model.listMeshes()[0].listPrimitives()[0];
  align(key, p);
  if (key === 'siegebow') drawBow(new Rig(doc, p, key));
  else if (type !== 'prop') riggers[type](new Rig(doc, p, key));
  relief(doc, p);
  const mat = p.getMaterial();
  const maps = [];
  for (const [name, tex] of [
    ['baseColor', mat.getBaseColorTexture()],
    ['metallicRoughness', mat.getMetallicRoughnessTexture()],
    ['normal', mat.getNormalTexture()],
  ]) {
    if (!tex) throw Error(`Missing map on ${key}`);
    const file = `${name}.${tex.getMimeType().split('/')[1]}`;
    write(join(dir, file), tex.getImage());
    maps.push(file);
  }
  const ext = data.image.split('.').pop();
  const reference = `reference.${ext}`;
  copyFileSync(join(root, `${key}.${ext}`), join(dir, reference));
  const bytes = await io.writeBinary(doc);
  write(join(dir, 'source.glb'), bytes);
  const name = `rites-${key}`;
  const entry = {
    name,
    reference,
    referenceFile: data.image,
    task,
    model: data.task.model_ids[0],
    export: data.export.export_id,
    raw,
    seconds: Math.round((Date.parse(data.task.finish_time) - Date.parse(data.task.create_time)) / 1000),
    game: null,
    settings: 'B8',
    dir,
    maps,
    clips: model.listAnimations().map((t) => t.getName()),
    joints: model.listSkins().map((t) => t.listJoints().length),
    format: [],
    triangles: p.getIndices().getCount() / 3,
    bytes: bytes.length,
    gameBytes: 0,
    lodBytes: 0,
    attachment: type === 'prop',
    usedBy: `native/bastion: skill/${skill}`,
  };
  const at = index.assets.findIndex((item) => item.name === name);
  if (at < 0) index.assets.push(entry);
  else index.assets[at] = entry;
  console.log(key, entry.triangles, bytes.length, entry.joints);
}
write(filename, `${JSON.stringify(index, null, 2)}\n`);
