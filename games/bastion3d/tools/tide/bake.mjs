// Bakes the sunken court's fighters: a skeleton measured on each delivered body, its skin, authored clips and its own
// weapon, as portable glTF. Usage (GLTF_TOOLS set): node tools/tide/bake.mjs <handover folder> <output folder> [id...]
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { bakeCast } from './bake-cast.mjs';
import { CAST } from './cast.mjs';

const [from, to, ...only] = process.argv.slice(2);
const { entries } = JSON.parse(readFileSync(path.join(from, '王庭交接清单.json'), 'utf8'));
const file = (id) => path.join(from, entries.find((e) => e.id === id).portable);
await bakeCast(
  CAST.filter((a) => !only.length || only.includes(a.id)),
  { file, to },
);
