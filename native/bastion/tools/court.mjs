// Bakes only the neutral houses with moves of their own into an existing pack, after their clips or budgets change.
// Run from the repository root: node native/bastion/tools/court.mjs
import { readFileSync as read, writeFileSync as write } from 'node:fs';
import { destination, geom } from '../../../experiments/godot-siege/baker.mjs';
import { sea, visitors } from './guards.mjs';

const dst = 'native/bastion/out/data/';
destination(dst);
const rows = (name) => read(`native/bastion/data/core/${name}.jsonl`, 'utf8').trim().split('\n').map(JSON.parse);
const rules = Object.fromEntries(rows('rules').map((r) => [r.key.replace('core:', ''), r.value]));
const { tide, sky } = rules;
const own = [...tide.fighters, ...sky.machines].map((f) => f.unit);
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
await sea(tide);
write(`${dst}geometry.json`, JSON.stringify(geom));
