// Bakes only the bodies of the calamities and what they hold, after tools/calamity.mjs. Run from the repository root:
// node native/bastion/tools/doom.mjs [M33 K24 R21 props ...]
import { readFileSync as read, writeFileSync as write } from 'node:fs';
import { destination, geom } from '../../../experiments/godot-siege/baker.mjs';
import { lord, props } from './colossi.mjs';
import { SERVANTS, servant } from './retinue.mjs';

const dst = 'native/bastion/out/data/';
const only = process.argv.slice(2);
destination(dst);
Object.assign(geom, JSON.parse(read(`${dst}geometry.json`)));
const rows = read('native/bastion/data/core/units.jsonl', 'utf8').trim().split('\n').map(JSON.parse);
for (const u of rows.filter((u) => u.lord && (!only.length || only.includes(u.art)))) {
  await lord({ id: u.art, clips: u.lord.clips }, dst);
  console.log(u.art, geom[u.art].poses ?? '');
}
for (const id of SERVANTS.filter((id) => !only.length || only.includes(id))) await servant(id, dst);
if (!only.length || only.includes('props')) await props(dst);
write(`${dst}geometry.json`, JSON.stringify(geom));
