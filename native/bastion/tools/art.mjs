// Offline conversion of existing meshes, portraits, field textures and short sound effects.
import { execFileSync } from 'node:child_process';
import { copyFileSync as copy, mkdirSync, readFileSync as read, writeFileSync as write } from 'node:fs';
import * as T from 'three';
import { destination, emit, geom, getModel, rough, sample, texture } from '../../../experiments/godot-siege/baker.mjs';
import { horde } from './barracks.mjs';
import { basic } from './basic.mjs';
import { colossi } from './colossi.mjs';
import { grand } from './grand.mjs';
import { sea, visitors } from './guards.mjs';
import { outposts } from './landmarks.mjs';
import { rounds } from './poise.mjs';
import { relics } from './relics.mjs';
import { wing } from './wing.mjs';
import { herd } from './yak.mjs';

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
await herd(dst);
await basic(roster.basic, troops, rules, dst);
for (const key of ['basalt', 'schist', 'iceSpire']) {
  const rock = await getModel(`ground/${key}`);
  emit(key, rock.parts[0], null, 0);
  texture(`ground/${key}/BaseColor-0.webp`, key, 256);
}
await relics(dst);
await wing();
await grand(dst);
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
await colossi(
  [...troops.values()].filter((u) => u.lord).map((u) => ({ id: u.art, clips: u.lord.clips })),
  dst,
);
await visitors(troops, roster.media, rules.wild.stag, dst, rules);
await sea(rules.tide);
await horde(rules.legion.kin, dst);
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
await (await import('./trees.mjs')).trees();
await (await import('./siege.mjs')).siege();
await (await import('./prop-detail.mjs')).details();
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
write(`${dst}rounds.json`, JSON.stringify(rounds));
await import('./soundscape.mjs');
