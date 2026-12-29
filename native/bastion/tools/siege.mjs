// Bake Tripo battle dressing and the two solid parts of the Father's spells into a full or incremental pack.
import { readFileSync as read, statSync, writeFileSync as write } from 'node:fs';
import { destination, geom } from '../../../experiments/godot-siege/baker.mjs';
import { levels, model, paint } from './siege-forms.mjs';
import { knell } from './siege-knell.mjs';

const dst = 'native/bastion/out/data/';
const sizes = {
  timber: [34000, 6700, 1350, 245],
  stone: [39000, 6700, 1150, 250],
  banner: [23500, 6400, 1450, 340],
  arms: [32200, 6800, 1700, 350],
  wreck: [61000, 14400, 2900, 580],
  shrub: [35000, 22000, 12500, 3200, 1500],
  log: [39500, 5900, 1100, 185],
  reeds: [25400, 5500, 1050, 210],
  rib: [1550],
  knell: [],
};

export async function siege() {
  for (const [id, budget] of Object.entries(sizes)) {
    const obj = await model(id);
    const key = `siege-${id}`;
    if (id === 'knell') knell(obj.geometry, dst);
    else levels(key, obj, dst, budget);
    const size = id === 'shrub' ? 2048 : id === 'rib' ? 512 : 1024;
    paint(id, dst, key, size);
  }
}

async function equip() {
  const { visitors } = await import('./guards.mjs');
  const readRows = (file) => read(`native/bastion/data/core/${file}.jsonl`, 'utf8').trim().split('\n').map(JSON.parse);
  const rules = Object.fromEntries(readRows('rules').map(({ key, value }) => [key.slice(5), value]));
  const troops = new Map(readRows('units').map((row) => [row.art, row]));
  const roster = JSON.parse(read('native/bastion/data/bake/actors.json'));
  await visitors(
    troops,
    roster.media.filter((u) => u.key === 'visitor-ogre'),
    rules.wild.stag,
    dst,
    rules,
  );
}

// Staging can start with a complete pre-existing pack. Never let an old two-piece club mask a new one.
export async function refresh() {
  const file = `${dst}geometry.json`;
  const present = JSON.parse(read(file));
  const time = (path) => statSync(path, { throwIfNoEntry: false })?.mtimeMs ?? 0;
  const names = [...Object.keys(sizes), 'club'];
  const inputs = names.flatMap((id) =>
    ['source.glb', 'baseColor.jpg', 'metallicRoughness.jpg', 'normal.png'].map((name) => `art/siege/${id}/${name}`),
  );
  const bakers = ['siege', 'siege-knell', 'siege-forms', 'prop-shade', 'guards', 'trees-pixels'].map(
    (key) => `native/bastion/tools/${key}.mjs`,
  );
  const latest = Math.max(...[...inputs, ...bakers, 'art/siege/shrub/canopy.lod'].map(time));
  const complete = (key, extra) =>
    ['.meshbin', '.png', '-orm.png', '-n.png', ...extra].every((suffix) => time(dst + key + suffix) >= latest);
  const recent = Object.keys(sizes).every((id) => {
    const key = `siege-${id}`;
    const extra = id === 'knell' ? ['.cuts'] : sizes[id].length > 1 ? ['.levels'] : [];
    return present[key] && complete(key, extra);
  });
  if (recent && present['visitor-ogre-held0']?.skin && complete('visitor-ogre-held0', ['.vat'])) return;
  destination(dst);
  await siege();
  await equip();
  delete present['visitor-ogre-held1'];
  write(file, JSON.stringify({ ...present, ...geom }));
}
if (import.meta.main) await refresh();
