// Offline conversion of existing meshes, portraits, field textures and short sound effects.
import { execFileSync } from 'node:child_process';
import { copyFileSync as copy, mkdirSync, readFileSync as read, writeFileSync as write } from 'node:fs';
import * as T from 'three';
import {
  destination,
  emit,
  fine,
  forms,
  geom,
  getModel,
  rough,
  sample,
  texture,
} from '../../../experiments/godot-siege/baker.mjs';
import { colossi } from './colossi.mjs';
import { visitors } from './guards.mjs';
import { outposts } from './landmarks.mjs';

const src = 'games/bastion3d/src/assets/';
const dst = 'native/bastion/out/data/';
mkdirSync(dst, { recursive: true });
destination(dst);
const baker = (name) => JSON.parse(read(`native/bastion/data/bake/${name}.json`));
const rows = (name) => read(`native/bastion/data/core/${name}.jsonl`, 'utf8').trim().split('\n').map(JSON.parse);
const rules = Object.fromEntries(rows('rules').map((row) => [row.key.slice(5), row.value]));
const troops = new Map(rows('units').map((row) => [row.art, row]));
const roster = baker('actors');
await outposts(rows('maps'), rules.frontier.label, baker('outposts'), dst);
const rigs = new Map(baker('rigs').map((r) => [r.name, r]));
function bake(key, part, ix, m) {
  const clips = ['Walk', 'Attack', 'Die', 'Idle', ...(m.casts ?? [])];
  emit(key, part, ix, clips.length * 20, (cb) => sample(m, clips, 20, cb));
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
for (const key of roster.basic) {
  const u = troops.get(key);
  const m = await getModel(`models/${key}`);
  const hero = u.hero;
  if (hero) {
    const spells = hero.skills
      .map((id) => rules.champion.spells.find((row) => row.key === id))
      .filter((s) => s.animation);
    m.casts = [...new Set(spells.map((s) => s.animation.clip))];
    for (const { animation: a } of spells) {
      const length = m.animations.find((c) => c.name === a.clip).duration;
      if (a.base !== 80 + 20 * m.casts.indexOf(a.clip) || Math.abs(length - a.length) > 0.00001)
        throw Error(`Stale timing for ${key} ${a.clip}`);
    }
  }
  for (const [k, prop] of u.gear.entries()) await equip(m, rigs.get(key).props[k], prop);
  bake(key, m.parts[0], hero ? null : fine(m.parts[0], 3600), m);

  if (hero || u.glow) finish(key, 'units', hero ? rigs.get(key).bodyGlow : u.glow);
  for (const level of ['mass', 'horizon']) {
    const ix = forms.get(`${key}-${level}`);
    if (ix) bake(`${key}-${level}`, m.parts[0], ix, m);
  }
  const channel = hero || u.glow ? 2 : 0;
  texture(
    `units/${key}/${key === 'walker-a' ? 'BaseColor-1.webp' : `BaseColor-${channel}.webp`}`,
    key,
    hero ? 1024 : 768,
  );
}
for (const key of ['basalt', 'schist', 'iceSpire']) {
  const rock = await getModel(`ground/${key}`);
  emit(key, rock.parts[0], null, 0);
  texture(`ground/${key}/BaseColor-0.webp`, key, 256);
}
for (const prop of ['arch', 'crown', 'creeper', 'spire']) {
  const key = `stag-thorn-${prop}`;
  const m = await getModel(`thornwood/props/${key}`);
  emit(key, m.parts[0], null, 0);
  texture(`thornwood/${key}/baseColor.png`, key, 512);
}
const plate = await getModel('models/iron-shield');
emit('plate', plate.parts[0], null, 0);
const wyrm = await getModel('models/frost-wyrm');
const mouth = wyrm.scene.getObjectByName('Mouth');
const jaw = [];
emit('frost-wyrm', wyrm.parts[0], null, 60, (cb) =>
  sample(wyrm, ['Hover', 'Fly', 'Breath'], 20, (i) => {
    jaw.push(mouth.getWorldPosition(new T.Vector3()).toArray());
    cb(i);
  }),
);
texture('units/frost-wyrm/BaseColor-0.webp', 'frost-wyrm', 1024);
if (jaw.length !== rules.champion.jaw.length) throw Error('Missing dragon frames');
await colossi([...troops.values()].filter((u) => u.lord).map((u) => ({ id: u.art, clips: u.lord.clips })));
await visitors(troops, roster.media, rules.wild.stag, dst);
const pine = await getModel('models/fir');
for (const [i, part] of pine.parts.entries()) {
  const bounds = new T.Box3().setFromObject(part);
  const centre = bounds.getCenter(new T.Vector3());
  const k = 5.73 / (bounds.max.y - bounds.min.y);
  part.matrixWorld.premultiply(new T.Matrix4().makeTranslation(-centre.x, -bounds.min.y, -centre.z));
  part.matrixWorld.premultiply(new T.Matrix4().makeScale(k * 1.4, k, k * 1.4));
  emit(`fir${i}`, part, null, 0);
  // Past ninety metres a tree is a hundred pixels tall at 4K.
  if (i === 1) emit('fir2', part, rough(part, 240), 0);
}
texture('terrain/fir/BaseColor-0.webp', 'pine', 1024);
for (const key of ['fern', 'sedge', 'meadow', 'pebble', 'granite', 'scree']) {
  const model = await getModel(`ground/${key}`);
  emit(`wild-${key}`, model.parts[0], null, 0);
  texture(`ground/${key}/BaseColor-0.webp`, `wild-${key}`, 512);
}
geom.lootChest = JSON.parse(read('art/relics/lootChest/near/mesh.json'));
copy('art/relics/lootChest/near/mesh.bin', `${dst}lootChest.meshbin`);
texture('relics/lootChest/near/color.webp', 'lootChest', 1152);
// Keep clip boundaries in PCM. A seek into an MP3 can bleed into the adjacent strike.
for (const atlas of ['combat', 'calamity', 'casts'])
  execFileSync(
    'ffmpeg',
    [
      '-loglevel',
      'error',
      '-y',
      '-i',
      `${src}sfx/sfx-${atlas}.mp3`,
      '-ac',
      '1',
      '-ar',
      '32000',
      '-f',
      's16le',
      `${dst}${atlas}.pcm`,
    ],
    { windowsHide: true },
  );
for (const key of [...rows('buildings').map((site) => site.art), 'house2', 'catapult2']) {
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
write(`${dst}geometry.json`, JSON.stringify(geom));
for (const name of [
  'portraits-units',
  'items-basic',
  'items-rare',
  'forge',
  'relics',
  'heirlooms',
  'regalia',
  'signatures',
  'portraits-buildings',
  'icons-stones-status',
  'siege2',
  'siege',
  'masonry',
  'icons-skills-extra',
  'icons-lich',
  'swordmaster',
  'talents',
  'icons-combat',
])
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
for (const [key, [start, len]] of Object.entries(baker('sounds'))) {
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
await import('./soundscape.mjs');
