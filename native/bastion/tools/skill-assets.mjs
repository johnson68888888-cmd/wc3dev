// Keep the Tripo banner, canister, glob and barbed blade in their original axes and vertex order.
import { copyFileSync, statSync, writeFileSync } from 'node:fs';

const dir = 'native/bastion/out/data/';
const props = {
  standard: 'sites/gateBanner',
  shell: 'ground/lavaBomb',
  acid: 'missiles/acidGlob',
  barb: 'relics/bloodBlade',
};
const modified = (file) => statSync(file, { throwIfNoEntry: false })?.mtimeMs ?? 0;
const inputs = ['native/bastion/tools/skill-assets.mjs', 'experiments/godot-siege/baker.mjs'];
const outputs = [`${dir}skill-props.json`];
for (const [key, path] of Object.entries(props)) {
  inputs.push(`art/${path}/BaseColor-0.webp`, `games/bastion3d/src/assets/${path}.glb`);
  outputs.push(`${dir}skill-${key}.meshbin`, `${dir}skill-${key}.webp`);
}
// Windows preserves the source WebP timestamps. The catalogue is written last and dates the whole bake.
if (outputs.some((file) => !modified(file)) || Math.max(...inputs.map(modified)) > modified(outputs[0])) {
  const { getModel, destination, emit, geom } = await import('../../../experiments/godot-siege/baker.mjs');
  destination(dir);
  const catalog = {};
  for (const [id, path] of Object.entries(props)) {
    const key = `skill-${id}`;
    const { parts } = await getModel(path);
    if (parts.length !== 1) throw Error(`Review mesh selection ${key}`);
    emit(key, parts[0], null, 0);
    catalog[key] = geom[key];
    copyFileSync(`art/${path}/BaseColor-0.webp`, `${dir + key}.webp`);
  }
  writeFileSync(outputs[0], JSON.stringify(catalog));
}
