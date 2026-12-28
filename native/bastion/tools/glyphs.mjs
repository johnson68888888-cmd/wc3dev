// Copy the web client's line icons into one table, so both clients draw the same shapes.
import { writeFileSync } from 'node:fs';

const icons = '../../../games/bastion3d/src/hud/icons/';
const [{ CONTROL_ICON }, { ATK_ICON, ARMOR_ICON, STAT_ICON }, { WORLD_ICON }, { STATUS_ICON }] = await Promise.all(
  ['controls.ts', 'stats.ts', 'world.ts', 'status.ts'].map((f) => import(icons + f)),
);
const groups = { '': WORLD_ICON, 'control:': CONTROL_ICON, 'atk:': ATK_ICON, 'arm:': ARMOR_ICON, 'stat:': STAT_ICON };
const { unpowered, switchedOff, overdrive } = STATUS_ICON;
groups['status:'] = { unpowered, switchedOff, overdrive };
const out = {};
for (const [prefix, table] of Object.entries(groups))
  for (const [key, g] of Object.entries(table)) out[prefix + key] = { d: g.d, f: g.f ?? '', c: g.c ?? '' };
writeFileSync('native/bastion/client/glyphs.json', `${JSON.stringify(out, null, 1)}\n`);
console.log(Object.keys(out).join(' '));
