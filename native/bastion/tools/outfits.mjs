// Keep incremental staging and a full bake on the same actor sources.
import { readFileSync as read, statSync, writeFileSync as write } from 'node:fs';
import { destination, geom } from '../../../experiments/godot-siege/baker.mjs';
import { mourner } from './barracks.mjs';
import { seams } from './refit.mjs';
import { dressed, sources, troop } from './wardrobe.mjs';

const dst = 'native/bastion/out/data/';
const time = (file) => statSync(file, { throwIfNoEntry: false })?.mtimeMs ?? 0;

export async function outfits() {
  const table = JSON.parse(read(dst + 'geometry.json'));
  const scripts = [
    'wardrobe',
    'stock',
    'scepter',
    'palm',
    'fingers',
    'knit',
    'gloves',
    'trains',
    'panels',
    'carry',
    'rest',
    'limbs',
    'clearance',
    'footwork',
    'ram-motion',
    'detail-paint',
    'legs',
    'siege-forms',
    'trees-pixels',
  ];
  const shared = scripts.map((id) => time('native/bastion/tools/' + id + '.mjs'));
  shared.push(time('native/bastion/data/bake/limbs.json'), time('native/bastion/data/bake/clearance.json'));
  let changed = false;
  destination(dst);
  for (const key of [...dressed, 'horde-father']) {
    const father = key === 'horde-father';
    const files = sources(father ? 'horde-hero' : key);
    const latest = father ? time('native/bastion/tools/barracks.mjs') : time('native/bastion/data/bake/holds.json');
    const stamp = Math.max(...files.map(time), latest, ...shared, seams());
    const list = ['.vat', '.meshbin', '.png', '-orm.png', '-n.png'];
    if (table[key]?.detail && list.every((s) => time(dst + key + s) >= stamp)) continue;
    if (father) await mourner(dst);
    else await troop(key, dst);
    changed = true;
  }
  if (changed) write(dst + 'geometry.json', JSON.stringify({ ...table, ...geom }));
}

if (import.meta.main) await outfits();
