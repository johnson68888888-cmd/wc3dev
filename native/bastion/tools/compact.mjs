// Assemble a portable data directory beside the untouched bake and check it against the source.
import assert from 'node:assert/strict';
import {
  constants,
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync as read,
  readdirSync,
  statSync,
  unlinkSync,
  writeFileSync as write,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { benchmark } from './asset-reads.mjs';
import { catalog, directReaders, pictures } from './pack-list.mjs';
import { audit } from './pose-audit.mjs';
import { compare, pack } from './tracks.mjs';

const root = resolve(import.meta.dirname, '..');
const source = join(root, 'out/data');
const target = join(root, 'out/compact');
const manifest = 'atlas.json';
const files = new Set(readdirSync(source, { recursive: true }).filter((f) => statSync(join(source, f)).isFile()));
const data = catalog(source);
const raw = directReaders(root);
const { skip, aliases, saved, bc7 } = pictures(source, data, files);
const total = (dir, names) => [...names].reduce((s, f) => s + statSync(join(dir, f)).size, 0);

function fresh(name) {
  const path = join(target, name);
  if (existsSync(path)) unlinkSync(path);
  return path;
}

function pair(dir, key) {
  return { vat: read(join(dir, `${key}.vat`)), mesh: read(join(dir, `${key}.meshbin`)) };
}

function build() {
  const tracks = {};
  const pending = new Set([...files].filter((f) => !skip.has(f)));
  fresh(manifest);
  for (const [key, spec] of Object.entries(data.actors)) {
    if (raw.has(key) || spec.palette) continue;
    const { vat, mesh } = pair(source, key);
    const result = pack(vat, spec);
    if (!result) continue;
    tracks[key] = result.layout;
    write(fresh(`${key}.vat`), result.vat, { flag: 'wx' });
    write(fresh(`${key}.meshbin`), Buffer.concat([mesh, result.index]), { flag: 'wx' });
    pending.delete(`${key}.vat`);
    pending.delete(`${key}.meshbin`);
  }
  for (const name of pending) copyFileSync(join(source, name), fresh(name), constants.COPYFILE_EXCL);
  for (const file of files) if (skip.has(file)) fresh(file);
  write(join(target, manifest), JSON.stringify({ tracks, aliases }), { flag: 'wx' });
}

function checkModels(tracks) {
  const rows = {};
  for (const [key, spec] of Object.entries(data.actors)) {
    const before = pair(source, key);
    const after = pair(target, key);
    const layout = tracks[key];
    try {
      if (raw.has(key) || spec.palette) assert.ok(!layout);
      compare(spec, before, { ...after, layout });
    } catch (error) {
      throw Error(`${key}: ${error.message}`, { cause: error });
    }
    rows[key] = {
      frames: spec.poses,
      vertices: spec.n,
      columns: layout?.count ?? spec.n,
      before: before.vat.length,
      after: after.vat.length,
      attribute: after.mesh.length - before.mesh.length,
      mm144Hz: 0,
      degrees: 0,
    };
  }
  for (const [key, spec] of Object.entries(data.extras)) {
    const bytes = read(join(source, `${key}.vat`));
    assert.equal(bytes.length, 8 * spec.width * spec.rows * spec.poses, key);
    assert.ok(bytes.equals(read(join(target, `${key}.vat`))), key);
    rows[key] = { frames: spec.poses, before: bytes.length, after: bytes.length, attribute: 0, mm144Hz: 0, degrees: 0 };
  }
  return rows;
}

function verify() {
  const atlas = JSON.parse(read(join(target, manifest)));
  assert.deepEqual(atlas.aliases, aliases);
  const expected = new Set([...files].filter((f) => !skip.has(f)).concat(manifest));
  const actual = readdirSync(target, { recursive: true }).filter((f) => statSync(join(target, f)).isFile());
  assert.deepEqual(new Set(actual), expected);
  for (const name of files) {
    if (skip.has(name)) continue;
    const key = name.slice(0, name.lastIndexOf('.'));
    if (/\.(vat|meshbin)$/.test(name) && data.actors[key]) continue;
    assert.ok(read(join(source, name)).equals(read(join(target, name))), name);
  }
  const models = checkModels(atlas.tracks);
  for (const file of files) {
    if (file.endsWith('.vat') && !skip.has(file)) assert.ok(models[file.slice(0, -4)], file);
  }
  const all = Object.values(models);
  const sum = (key) => all.reduce((s, r) => s + r[key], 0);
  const summary = {
    before: total(source, files),
    after: total(target, expected),
    rawVat: total(
      source,
      [...files].filter((f) => f.endsWith('.vat')),
    ),
    activeVat: sum('before'),
    compactVat: sum('after'),
    attributes: sum('attribute'),
    rawBc7: bc7,
    sharedBc7: saved,
    files: [files.size, actual.length],
    aliased: Object.keys(aliases).length,
    frames: sum('frames'),
    packed: Object.keys(atlas.tracks).length,
    checked: all.length,
  };
  const omitted = [...files].filter((f) => skip.has(f));
  if (process.argv.includes('--audit')) {
    summary.motion = audit(source, data, models);
    summary.reads = benchmark(source, target, { files, skip, aliases, models });
  }
  mkdirSync(join(root, 'target'), { recursive: true });
  write(join(root, 'target/compact.json'), JSON.stringify({ summary, omitted, aliases, models }, null, 2));
  console.log(JSON.stringify(summary, null, 2));
}

assert.ok(!files.has(manifest), 'Expected a raw bake');
for (const dir of [target, join(target, 'core'), join(target, 'music')]) {
  mkdirSync(dir, { recursive: true });
  assert.ok(!lstatSync(dir).isSymbolicLink(), dir);
}
if (!process.argv.includes('--verify')) build();
verify();
