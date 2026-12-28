// Bakes only the neutral houses with moves of their own into an existing pack, after their clips or budgets change.
// Run from the repository root: node native/bastion/tools/court.mjs
import { readFileSync as read, writeFileSync as write } from 'node:fs';
import { destination, geom } from '../../../experiments/godot-siege/baker.mjs';
import { sea, visitors } from './guards.mjs';

const dst = 'native/bastion/out/data/';
destination(dst);
const rows = (name) => read(`native/bastion/data/core/${name}.jsonl`, 'utf8').trim().split('\n').map(JSON.parse);
const rules = Object.fromEntries(rows('rules').map((r) => [r.key.replace('core:', ''), r.value]));
const { tide, sky, arcane } = rules;
/** Named on the command line, or all of them. */
const asked = process.argv.slice(2);
const own = [...tide.fighters, ...sky.machines, ...arcane.kin]
  .map((f) => f.unit)
  .filter((u) => !asked.length || asked.some((a) => u.includes(a)));
const troops = new Map(rows('units').map((row) => [row.art, row]));
const { media } = JSON.parse(read('native/bastion/data/bake/actors.json'));
Object.assign(geom, JSON.parse(read(`${dst}geometry.json`)));
await visitors(
  troops,
  media.filter((m) => own.includes(troops.get(m.key).key)),
  null,
  dst,
  rules,
);
if (!asked.length) await sea(tide);
write(`${dst}geometry.json`, JSON.stringify(geom));
