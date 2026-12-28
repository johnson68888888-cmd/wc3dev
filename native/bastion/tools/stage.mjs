// Put a complete runtime project next to the offline asset pack. Directories are isolated from the web game.
import { copyFileSync as copy, cpSync, mkdirSync, writeFileSync } from 'node:fs';

const root = 'native/bastion/';
const out = `${root}out/`;
const lab = 'experiments/godot-siege/game/';
mkdirSync(`${out}.godot`, { recursive: true });
cpSync(`${root}client`, out, { recursive: true });
cpSync(`${root}data/core`, `${out}data/core`, { recursive: true });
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
