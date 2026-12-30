// Update construction and the standalone lab exhibits on an existing install. A batch of working
// parts and its table must be rebuilt together: pivots and index lists refer to the same vertex order.
import { execFileSync } from 'node:child_process';
import { readFileSync as read, readdirSync, statSync, writeFileSync as write } from 'node:fs';
import { destination, geom } from '../../../experiments/godot-siege/baker.mjs';
import { building } from './landmarks.mjs';
import { surface } from './surfaces.mjs';
import { HERD } from './yak.mjs';

const dst = 'native/bastion/out/data/';
const root = 'native/bastion/tools/';
const time = (file) => statSync(file, { throwIfNoEntry: false })?.mtimeMs ?? 0;
const source = (...names) => Math.max(...names.map((name) => time(root + name + '.mjs')));
const latest = (...groups) =>
  Math.max(
    ...groups.flatMap((group) =>
      readdirSync('art/' + group).map((id) => time(`art/${group}/${id}/detail/surface.glb`)),
    ),
  );
const bake = (script) => execFileSync(process.execPath, [script + '.mjs'], { stdio: 'inherit', windowsHide: true });

async function landmarks(common) {
  const catalog = dst + 'geometry.json';
  const table = JSON.parse(read(catalog));
  const recipe = 'native/bastion/data/bake/outposts.json';
  const since = Math.max(common, time(recipe), source('landmarks', 'trees-pixels', 'steel', 'joints'));
  let changed = false;
  destination(dst);
  for (const p of JSON.parse(read(recipe))) {
    if (p.key === HERD) continue;
    const art = `art/${p.file.slice(0, p.file.lastIndexOf('/'))}/`;
    const files = readdirSync(art).filter((n) => /^(basecolor|normal|metal|orm|color)/i.test(n));
    const newest = Math.max(
      since,
      ...files.map((n) => time(art + n)),
      time(surface(p.url) ?? ''),
      time(surface(p.url, true) ?? ''),
    );
    const key = dst + p.key;
    if (table[p.key]?.detail && ['.meshbin', '.png', '-orm.png', '-n.png'].every((s) => time(key + s) >= newest))
      continue;
    await building(p, dst);
    changed = true;
  }
  if (changed) write(catalog, JSON.stringify({ ...table, ...geom }));
}

export async function masonry() {
  const common = source('masonry', 'surfaces', 'prop-shade', 'mesh-file', 'siege-forms');
  const siege = Math.max(common, latest('legion'), source('skins'));
  const director = 'experiments/godot-siege/colony';
  const archive = latest('sites', 'terrain', 'props', 'tide');
  const weapons = ['E7', 'W1', 'W3', 'W4'].map((k) => time(`art/tide/${k}/detail/bind.glb`));
  const colours = readdirSync('art/sky').map((id) => time('art/sky/' + id + '/detail/pigment.jpg'));
  if (
    time(dst + 'mechs.json') <
    Math.max(...colours, common, source('mechs', 'mech-parts', 'steel', 'joints', 'trees-pixels'))
  )
    bake(root + 'mechs');
  if (time(dst + 'colony.json') < Math.max(siege, source('colony', 'colony-parts'))) bake(root + 'colony');
  if (time(dst + 'director.json') < Math.max(siege, latest('calamity'), time(director + '.mjs'), source('bind')))
    bake(director);
  if (time(dst + 'props.json') < Math.max(archive, common, ...weapons, source('props', 'bind', 'skins')))
    bake(root + 'props');
  await landmarks(common);
}
if (import.meta.main) await masonry();
