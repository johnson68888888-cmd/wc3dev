// Put a complete runtime project next to the offline asset pack. Directories are isolated from the web game.
import { execFileSync } from 'node:child_process';
import { copyFileSync as copy, cpSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { statuses } from './status-art.mjs';

const root = 'native/bastion/';
const out = `${root}out/`;
const lab = 'experiments/godot-siege/game/';
mkdirSync(`${out}.godot`, { recursive: true });
cpSync(`${root}client`, out, { recursive: true });
const modified = (file) => statSync(file, { throwIfNoEntry: false })?.mtimeMs ?? 0;
const inputs = [
  `${root}tools/skill-motion.mjs`,
  `${root}tools/companions/hands.mjs`,
  `${root}tools/bow.mjs`,
  `${root}tools/clearance.mjs`,
  `${root}tools/limbs.mjs`,
  `${root}data/bake/clearance.json`,
  `${root}data/bake/limbs.json`,
  `${root}tools/skill-forms.mjs`,
  `${root}tools/skill-gestures.mjs`,
  `${root}tools/skill-actions.mjs`,
  `${root}tools/skill-duel.mjs`,
  'games/bastion3d/src/assets/models/ranger.glb',
  `${root}tools/skill-cloth.mjs`,
  `${root}tools/panels.mjs`,
  `${root}tools/skill-settle.mjs`,
  'games/bastion3d/src/assets/models/blade-sword.glb',
  `${root}client/skills/casts.json`,
  `${root}data/bake/rigs.json`,
  'experiments/godot-siege/baker.mjs',
  'games/bastion3d/src/assets/models/blademaster.glb',
];
mkdirSync(`${out}data`, { recursive: true });
statuses();
cpSync('art/music', `${out}data/music`, { recursive: true });
const older = (file, tool) => modified(`${out}data/${file}`) < modified(`${root}tools/${tool}`);
if (['soundscape', 'voices'].some((key) => older('soundscape.json', key + '.mjs'))) await import('./soundscape.mjs');
if (older('soil-fine-alb.mips', 'soil.mjs')) (await import('./soil.mjs')).lay();
const treeInputs = ['trees', 'trees-crown', 'trees-leaves', 'trees-pixels', 'trees-wood'];
if (
  ['oak', 'birch'].some(
    (id) =>
      treeInputs.some((key) => older(`${id}2.meshbin`, `${key}.mjs`)) ||
      ['crown.json', 'source.glb', 'reference.jpeg', 'baseColor.jpg'].some(
        (name) => modified(`${out}data/${id}2.meshbin`) < modified(`art/terrain/${id}/${name}`),
      ),
  )
)
  await (await import('./trees.mjs')).plant();
await (await import('./siege.mjs')).refresh();
await (await import('./prop-detail.mjs')).details();
await (await import('./ram.mjs')).refresh();
await (await import('./outfits.mjs')).outfits();
await (await import('./refit.mjs')).refit();
await (await import('./masonry.mjs')).masonry();
(await import('./facade.mjs')).barracks(out + 'data/');
await (await import('./factions/bake.mjs')).refresh();
// Finish poses last. A later merge from a builder would restore pre-fit sockets and bounds.
(await import('./sew.mjs')).sew(out + 'data/');
await (await import('./ranks.mjs')).ranks(out + 'data/');
const poses = ['moves.vat', 'moves.json', 'arts.vat', 'arts.json', 'rise.vat', 'lower.vat'];
if (poses.some((file) => modified(`${out}data/skill-${file}`) < Math.max(...inputs.map(modified))))
  await import('./skill-motion.mjs');
await import('./skill-assets.mjs');
await import('./companions/pack.mjs');
cpSync(`${root}data/core`, `${out}data/core`, { recursive: true });
const sheet = `${root}client/skills/casts.json`;
const wings = `${root}client/skills/flight/beats.json`;
const surfaces = [
  `${root}tools/flight-parts.mjs`,
  ...['geometry.json', 'verdictBlade.meshbin'].map((f) => `${out}data/${f}`),
];
const baked = ['parts.json', 'verdictBlade.meshbin'];
if (baked.some((file) => modified(`${out}data/flight-${file}`) < Math.max(...surfaces.map(modified))))
  await import('./flight-parts.mjs');
const auras = `${root}client/skills/auras.json`;
const sounds = [
  auras,
  `${root}tools/aura-sound.mjs`,
  wings,
  `${root}tools/flight-foley.mjs`,
  `${root}tools/skill-sound.mjs`,
  `${root}tools/companions/foley.mjs`,
  `${root}tools/companions/orders.mjs`,
  `${root}tools/skill-cues.mjs`,
  `${root}tools/skill-foley.mjs`,
  `${root}tools/skill-sounds-extra.mjs`,
  sheet,
  `${root}data/core/rules.jsonl`,
  ...['combat.pcm', 'calamity.pcm', 'casts.pcm', 'bodies.pcm', 'soundscape.json'].map((key) => `${out}data/${key}`),
];
const fresh = Math.max(...sounds.map(modified));
const { casts } = JSON.parse(readFileSync(sheet));
const keys = Object.keys(casts);
for (const [key, row] of Object.entries(casts)) if (row.section === 'summons') keys.push(`order-${key}`);
keys.push(...Object.keys(JSON.parse(readFileSync(wings)).wings));
for (const key of Object.keys(JSON.parse(readFileSync(auras)).fields)) keys.push(key, key + '-idle');
if (keys.some((key) => modified(`${out}data/skill-${key}.wav`) < fresh)) await import('./skill-sound.mjs');
copy(`${root}data/bake/formation.bin`, `${out}data/formation.bin`);
const shared = [
  'actor.gdshader',
  'field.gdshader',
  'needles.gdshader',
  'blob.gdshader',
  'geometry.gd',
  'field.gd',
  'cache.gd',
  'rites.gd',
  'jaw.gd',
  'embers.gdshader',
  'flame.gdshader',
  'relic.gdshader',
  'dust.gdshader',
  'turf.gdshader',
  'jaw.gdshader',
];
for (const f of shared) copy(lab + f, out + f);
// The pack may still hold a file that no longer comes along. Whatever a script loads has to be put there by this run.
const brought = new Set([
  ...shared,
  ...readdirSync(`${root}client`, { recursive: true }).map((f) => f.replaceAll('\\', '/')),
]);
for (const f of [...brought].filter((name) => /\.(?:gd|gdshader|gdshaderinc)$/.test(name)))
  for (const [, need] of readFileSync(out + f, 'utf8').matchAll(
    /(?:load\(|extends |#include )"res:\/\/([^"%]+\.\w+)"/g,
  ))
    if (!brought.has(need)) throw new Error(`${f} loads ${need}, which is not staged`);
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
copy('art/factions/portraits.webp', `${out}data/factions.webp`);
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
// No script of ours has a global name. The release engine reports an error when the list is not there.
writeFileSync(`${out}.godot/global_script_class_cache.cfg`, 'list=[]\n');
writeFileSync(`${out}data/.gdignore`, '');
if (modified(out + 'engine.exe')) {
  const script = resolve(root, 'tools/squeeze.gd');
  const orders = (await import('./pigment.mjs')).pigment(out + 'data/');
  const args = ['--headless', '--path', out, '--script', script, '--', resolve(out, 'data'), 'props', ...orders];
  execFileSync(out + 'engine.exe', args, { windowsHide: true, stdio: 'inherit' });
}
if (process.argv.includes('--compact')) await import('./compact.mjs');
