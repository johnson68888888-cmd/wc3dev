// Put a complete runtime project next to the offline asset pack. Directories are isolated from the web game.
import { copyFileSync as copy, cpSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';

const root = 'native/bastion/';
const out = `${root}out/`;
const lab = 'experiments/godot-siege/game/';
mkdirSync(`${out}.godot`, { recursive: true });
cpSync(`${root}client`, out, { recursive: true });
const modified = (file) => statSync(file, { throwIfNoEntry: false })?.mtimeMs ?? 0;
const inputs = [
  `${root}tools/skill-motion.mjs`,
  `${root}tools/skill-cloth.mjs`,
  `${root}tools/skill-settle.mjs`,
  'games/bastion3d/src/assets/models/blade-sword.glb',
  `${root}client/skills/casts.json`,
  `${root}data/bake/rigs.json`,
  'experiments/godot-siege/baker.mjs',
  'games/bastion3d/src/assets/models/blademaster.glb',
];
mkdirSync(`${out}data`, { recursive: true });
const poses = ['moves.vat', 'moves.json', 'rise.vat', 'lower.vat'];
if (poses.some((file) => modified(`${out}data/skill-${file}`) < Math.max(...inputs.map(modified))))
  await import('./skill-motion.mjs');
cpSync(`${root}data/core`, `${out}data/core`, { recursive: true });
const sheet = `${root}client/skills/casts.json`;
const sounds = [
  `${root}tools/skill-sound.mjs`,
  sheet,
  `${root}data/core/rules.jsonl`,
  ...['combat.pcm', 'calamity.pcm', 'casts.pcm', 'bodies.pcm', 'soundscape.json'].map((key) => `${out}data/${key}`),
];
const fresh = Math.max(...sounds.map(modified));
if (Object.keys(JSON.parse(readFileSync(sheet)).casts).some((key) => modified(`${out}data/skill-${key}.wav`) < fresh))
  await import('./skill-sound.mjs');
copy(`${root}data/bake/formation.bin`, `${out}data/formation.bin`);
for (const f of [
  'actor.gdshader',
  'field.gdshader',
  'needles.gdshader',
  'blob.gdshader',
  'geometry.gd',
  'field.gd',
  'cache.gd',
  'rites.gd',
  'jaw.gd',
  'flame.gdshader',
  'embers.gdshader',
  'relic.gdshader',
  'dust.gdshader',
  'turf.gdshader',
  'jaw.gdshader',
])
  copy(lab + f, out + f);
copy(`${root}target/release/bastion_native.dll`, `${out}bastion_native.dll`);
for (const name of [
  'frontier',
  'hiring',
  'pact',
  'woodland',
  'stag',
  'court',
  'machines',
  'mages',
  'studies',
  'calamity',
  'retinue',
  'keeps',
  'spires',
  'mech',
]) {
  copy(`games/bastion3d/src/assets/icons/2x/${name}.webp`, `${out}data/${name}.webp`);
}
copy('games/bastion3d/src/assets/legion/fx/stamps.webp', `${out}data/stamps.webp`);
copy(`${root}data/bake/horde.webp`, `${out}data/horde.webp`);
for (const tile of ['cliff', 'cliff-relief', 'seabed'])
  copy(`games/bastion3d/src/assets/ground/${tile}.webp`, `${out}data/${tile}.webp`);
copy('games/bastion3d/src/assets/warehouse.webp', `${out}data/warehouse.webp`);
for (const key of ['cinzel-700', 'ma-shan-zheng', 'noto-serif-sc-900'])
  copy(`games/bastion3d/src/assets/fonts/${key}.woff2`, `${out}data/${key}.woff2`);
for (const key of ['cinzel', 'ma-shan-zheng', 'noto-serif-sc'])
  copy(`games/bastion3d/src/assets/fonts/OFL-${key}.txt`, `${out}data/OFL-${key}.txt`);
writeFileSync(`${out}.godot/extension_list.cfg`, 'res://bastion.gdextension\n');
writeFileSync(`${out}data/.gdignore`, '');
