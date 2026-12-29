// Bake Tripo battle dressing and the two solid parts of the Father's spells into a full or incremental pack.
import { readFileSync as read, statSync, writeFileSync as write } from 'node:fs';
import { destination, geom } from '../../../experiments/godot-siege/baker.mjs';
import { levels, model, paint } from './siege-forms.mjs';
import { knell } from './siege-knell.mjs';

const dst = 'native/bastion/out/data/';
const sizes = {
  timber: [5800, 1100, 220],
  stone: [6200, 1000, 230],
  banner: [6800, 1420, 340],
  arms: [6500, 1380, 340],
  wreck: [12500, 2600, 530],
  shrub: [7600, 960, 200],
  log: [5000, 820, 160],
  reeds: [4200, 800, 185],
  rib: [1550],
  knell: [],
};

export async function siege() {
  for (const [id, budget] of Object.entries(sizes)) {
    const obj = await model(id);
    const key = `siege-${id}`;
    if (id === 'knell') knell(obj.geometry, dst);
    else levels(key, obj, dst, budget);
    paint(id, dst, key, ['knell', 'wreck', 'banner'].includes(id) ? 1024 : 512);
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
  const bakers = ['siege', 'siege-knell', 'siege-forms', 'guards', 'trees-pixels'].map(
    (key) => `native/bastion/tools/${key}.mjs`,
  );
  const latest = Math.max(...[...inputs, ...bakers].map(time));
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
