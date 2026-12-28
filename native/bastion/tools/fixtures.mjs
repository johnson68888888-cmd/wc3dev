// The part of the asset pack the Rust tests read, made without a browser, a GPU or Godot. CI runs it on a clean
// checkout.
import { copyFileSync as copy, cpSync, existsSync, mkdirSync, writeFileSync as write } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { bundle } from '../../../scripts/bundle.ts';

const root = 'native/bastion/';
const out = `${root}out/data/`;
mkdirSync(out, { recursive: true });
await import('./atlas.mjs');
cpSync(`${root}data/core`, `${out}core`, { recursive: true });
copy(`${root}data/bake/formation.bin`, `${out}formation.bin`);
// The drill field: the same siege the browser bake photographs, read straight from the simulation. A machine that has
// the full bake keeps it, since the client also draws from these two files.
if (!existsSync(`${out}forest.json`) || !existsSync(`${out}terrain.bin`)) {
  const siege = await import(pathToFileURL(await bundle('experiments/godot-siege/encounter.mjs', 'field')));
  siege.reset(siege.make().data);
  write(`${out}terrain.bin`, siege.heights());
  write(`${out}forest.json`, JSON.stringify([0, siege.forest()]));
}
