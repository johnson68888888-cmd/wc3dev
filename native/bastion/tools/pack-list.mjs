// Resolve the client's actor catalog, exceptional readers and picture aliases before copying a portable pack.
import assert from 'node:assert/strict';
import { hash } from 'node:crypto';
import { readFileSync as read } from 'node:fs';
import { join } from 'node:path';

export function catalog(root) {
  const json = (name) => JSON.parse(read(join(root, `${name}.json`)));
  const music = json('music/playlist');
  for (const key of Object.values(music).flat()) {
    const file = join(root, 'music', `${key}.ogg`);
    assert.equal(read(file).toString('ascii', 0, 4), 'OggS', file);
  }
  const rows = (name) =>
    read(join(root, 'core', `${name}.jsonl`), 'utf8')
      .trim()
      .split('\n')
      .map(JSON.parse);
  const director = json('director');
  const models = json('geometry');
  const units = rows('units');
  const rules = Object.fromEntries(rows('rules').map(({ key, value }) => [key.slice(5), value]));
  const skill = json('skill-moves');
  const poses = skill.table.settle.frames;
  const extras = {
    'skill-moves': skill,
    'skill-arts': json('skill-arts'),
    'skill-rise': { ...models.blademaster, poses },
    'skill-lower': { ...models['blade-sword'], poses },
  };
  const actors = Object.fromEntries(Object.entries(models).filter(([, d]) => d.poses));
  for (const unit of units) {
    for (const key of [unit.model ?? unit.art, ...unit.gear, ...(unit.lord?.gear ?? [])]) assert.ok(models[key], key);
  }
  return { actors, extras, models, units, rules, works: json('works'), director };
}

// These meshes also feed shaders using the original vertex number or the lab's concatenated pose files.
export function directReaders(root) {
  const keys = new Set(['blademaster', 'blade-sword', 'frost-knight', 'frost-sword', 'BEAST', 'N02-shade']);
  keys.add('ranger-bow');
  for (const [path, name] of [
    ['deeds/court', 'FORMS'],
    ['deeds/horde', 'TWICE'],
  ]) {
    const text = read(join(root, 'client', `${path}.gd`), 'utf8');
    const line = text.split('\n').find((s) => s.startsWith(`const ${name}`));
    assert.ok(line, `Review secondary VAT readers in ${path}`);
    for (const [, key] of line.matchAll(/"([^"]+)"/g)) keys.add(key);
  }
  return keys;
}

function retired(data, files) {
  const skip = unusedBuildings(data, files);
  // The two cards use board() and page(). The ground only binds snag0 and snag1.
  for (const key of ['DECK', 'FOLIO', 'snag2']) skip.add(`${key}.meshbin`);
  const old = [
    'champion',
    'S0[24](?:-mass|-horizon)?',
    'visitor-chief[012]',
    'visitor-ogre-held1',
    String.raw`[\w-]+-shadow`,
  ];
  const stale = new RegExp(String.raw`^(${old.join('|')})(?:-orm|-n)?\.(?:bc7|meshbin|vat|png)$`);
  for (const file of files) {
    const key = stale.exec(file)?.[1];
    if (key && !data.models[key]) skip.add(file);
    if (/^skill-(rise|lower|moves|arts)\.meshbin$/.test(file)) skip.add(file);
    if (/^flight-((membrane|ravenWing)\.meshbin|quills\.json)$/.test(file)) skip.add(file);
    if (/(?:\.png|Normal-2\.webp|MetallicRoughness-1\.webp)$/.test(file) && files.has(file.replace(/\.\w+$/, '.bc7')))
      skip.add(file);
  }
  return skip;
}

const MAPS = ['', 'MetallicRoughness-1', 'Normal-2'].flatMap((m) => ['.png', '.webp', '.bc7'].map((ext) => m + ext));

// Dictionary.merge keeps the existing works entry. Its near and distant meshes differ from the director's.
function unusedBuildings(data, files) {
  const active = { ...data.director.works, ...data.works };
  const used = new Set(
    Object.values(active)
      .flat()
      .flatMap((r) => [r.mesh, r.paint]),
  );
  const rows = Object.values(data.director.works).flat();
  const shapes = rows.filter((r) => !used.has(r.mesh)).map((r) => `${r.mesh}.bin`);
  const paints = rows.filter((r) => !used.has(r.paint)).flatMap((r) => MAPS.map((m) => r.paint + m));
  return new Set([...shapes, ...paints].filter((name) => files.has(name)));
}

function levels(b, file) {
  let w = b.readUInt32LE();
  let h = b.readUInt32LE(4);
  let size = 8;
  assert.ok(w && h, file);
  while (true) {
    size += Math.ceil(w / 4) * Math.ceil(h / 4) * 16;
    if (w === 1 && h === 1) break;
    w = Math.max(1, w >> 1);
    h = Math.max(1, h >> 1);
  }
  assert.equal(b.length, size, file);
}

export function pictures(source, data, files) {
  const skip = retired(data, files);
  const aliases = {};
  const found = new Map();
  let saved = 0;
  let bc7 = 0;
  // Prefer unit names so lab/warm.gd can still discover their surfaces by filename.
  const rank = (f) => Number(!data.models[f.slice(0, -4).replace(/-(orm|n|lit)$/, '')]);
  for (const file of [...files].sort((a, b) => rank(a) - rank(b))) {
    if (!/\.(bc7|png)$/.test(file)) continue;
    const b = read(join(source, file));
    if (file.endsWith('.bc7')) {
      levels(b, file);
      bc7 += b.length - 8;
    }
    if (skip.has(file)) continue;
    const id = file.slice(-4) + hash('sha256', b);
    if (!found.has(id)) {
      found.set(id, file);
      continue;
    }
    const base = found.get(id);
    assert.ok(read(join(source, base)).equals(b), file);
    aliases[file.slice(0, -4)] = base.slice(0, -4);
    skip.add(file);
    if (file.endsWith('.bc7')) saved += b.length - 8;
  }
  return { skip, aliases, saved, bc7 };
}
