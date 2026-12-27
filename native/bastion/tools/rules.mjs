// Generate simulation and presentation data before building the playable client.
import { mkdirSync, writeFileSync as write } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { bundle } from '../../../scripts/bundle.ts';

import { assembly } from './assembly.mjs';

const dir = 'native/bastion/out/data/';
mkdirSync(dir, { recursive: true });
const { rules, sounds, rigs } = await import(pathToFileURL(await bundle('native/bastion/tools/tables.mjs', 'tables')));
await assembly(rules);
for (const [i, r] of rigs.entries()) rules.units[6 + i].factor = r.perSc / r.restH;
write(`${dir}rigs.json`, JSON.stringify(rigs));
write(`${dir}rules.json`, JSON.stringify(rules));
write(`${dir}sounds.json`, JSON.stringify(sounds));
console.log(
  rules.buildings.map((b) => [b.key, b.width, b.train]),
  rules.units.map((u) => [u.key, u.hp, u.needs]),
);
