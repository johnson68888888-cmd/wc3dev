// Offline conversion of existing meshes, portraits, field textures and short sound effects.
import { execFileSync } from 'node:child_process';
import { copyFileSync as copy, existsSync, readFileSync as read, writeFileSync as write } from 'node:fs';
import * as T from 'three';
import { destination, emit, forms, geom, getModel, sample, texture } from '../../../experiments/godot-siege/baker.mjs';
import './rules.mjs';

const src = 'games/bastion3d/src/assets/';
const dst = 'native/bastion/out/data/';
destination(dst);
const rules = JSON.parse(read(`${dst}rules.json`));
const rigs = JSON.parse(read(`${dst}rigs.json`));
const gear = [['ranger-bow'], ['iron-hammer', 'iron-shield'], ['blade-sword'], ['frost-sword']];
function bake(key, part, ix, m) {
  emit(key, part, ix, 80, (cb) => sample(m, ['Walk', 'Attack', 'Die', 'Idle'], 20, cb));
}
function finish(key, kind, strength) {
  geom[key].glow = strength;
  for (const suffix of ['Emissive-0', 'MetallicRoughness-3']) {
    copy(`art/${kind}/${key}/${suffix}.webp`, `${dst}${key}${suffix}.webp`);
  }
}
async function equip(m, spec, prop) {
  const item = await getModel(`models/${prop}`);
  const up = new T.Vector3(...spec.up).normalize();
  const front = new T.Vector3(...spec.front).normalize();
  const right = up.clone().cross(front).normalize();
  front.crossVectors(right, up).normalize();
  const grip = new T.Group();
  grip.position.set(...spec.pos);
  grip.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(right, up, front));
  grip.scale.setScalar(spec.scale);
  grip.add(item.scene);
  m.scene.getObjectByName(spec.bone).add(grip);
  bake(prop, item.parts[0], null, m);
  finish(prop, 'props', spec.glow);
  texture(`props/${prop}/BaseColor-2.webp`, prop, 512);
}
for (const [i, u] of rules.units.entries()) {
  const key = u.key;
  const m = await getModel(`models/${key}`);
  const hero = i >= 6 && i < 10;
  const lod = `${src}models/${key}.lod`;
  u.gear = hero ? gear[i - 6] : [];
  for (const [k, prop] of u.gear.entries()) await equip(m, rigs[i - 6].props[k], prop);
  bake(key, m.parts[0], !hero && existsSync(lod) ? read(lod) : null, m);
  u.height = geom[key].max[1] + 0.23;
  if (hero || i === 14) finish(key, 'units', hero ? rigs[i - 6].bodyGlow : 3.4);
  for (const level of ['mass', 'horizon']) {
    const ix = forms.get(`${key}-${level}`);
    if (ix) bake(`${key}-${level}`, m.parts[0], ix, m);
  }
  const channel = hero || i === 14 ? 2 : 0;
  texture(
    `units/${key}/${key === 'walker-a' ? 'BaseColor-1.webp' : `BaseColor-${channel}.webp`}`,
    key,
    hero ? 1024 : 768,
  );
}
for (const site of rules.buildings) {
  const key = site.key;
  const m = await getModel(`buildings/${key}`);
  emit(key, m.parts[0], null, 0);
  const level = read(`${src}buildings/${key}.lod`);
  emit(
    `${key}-far`,
    m.parts[0],
    Buffer.concat([level.subarray(0, 4), level.subarray(12, 12 + level.readUInt32LE(4))]),
    0,
  );
  texture(`buildings/${key}/BaseColor-0.webp`, key, 2048);
  for (const suffix of ['Normal-2', 'MetallicRoughness-1'])
    copy(`art/buildings/${key}/${suffix}.webp`, `${dst + key + suffix}.webp`);
}
write(`${dst}rules.json`, JSON.stringify(rules));
write(`${dst}geometry.json`, JSON.stringify(geom));
for (const name of ['portraits-units', 'portraits-buildings', 'icons-stones-status', 'siege2', 'masonry'])
  copy(`${src}icons/2x/${name}.webp`, `${dst + name}.webp`);
copy(`${src}loading-bg-2x.webp`, `${dst}splash.webp`);
for (const file of [
  'grass.rgba',
  'dirt.rgba',
  'cobble.rgba',
  'needles.rgba',
  'distant.json',
  'distant.meshbin',
  'forest.json',
  'terrain.bin',
  'splat.bin',
])
  copy(`shots/duel/data/${file}`, dst + file);
for (const [key, [start, len]] of Object.entries(JSON.parse(read(`${dst}sounds.json`)))) {
  execFileSync(
    'ffmpeg',
    [
      '-loglevel',
      'error',
      '-y',
      '-ss',
      String(start),
      '-t',
      String(len),
      '-i',
      `${src}sfx/sfx-atlas.mp3`,
      '-ac',
      '1',
      '-ar',
      '44100',
      `${dst + key}.wav`,
    ],
    { windowsHide: true },
  );
}
