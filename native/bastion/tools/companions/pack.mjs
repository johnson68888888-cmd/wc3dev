// Convert each ordinary glTF to a pooled skin, two index ranges and a small bone palette for Godot.

import { execFileSync } from 'node:child_process';
import { readFileSync as read, readdirSync, statSync, writeFileSync as write } from 'node:fs';
import { stain } from '../gloves.mjs';
import { tangentFrame } from '../surfaces.mjs';
import { load, save } from '../trees-pixels.mjs';
import { gauntlet } from './clasp.mjs';
import { distant } from './distance.mjs';
import { fitRig } from './fitting.mjs';
import { forms, reuse, shapes } from './forms.mjs';
import { sample } from './palette.mjs';
import { gaits } from './stride.mjs';

const root = 'native/bastion/';
const output = `${root}out/data/rite-`;
const assets = { ...Object.fromEntries(Object.keys(forms).map((k) => [k, `rites/${k}`])), ...reuse };
const modified = (f) => statSync(f, { throwIfNoEntry: false })?.mtimeMs ?? 0;
const handTools = ['palm', 'fingers', 'gloves', 'trees-pixels', 'weave', 'surfaces'].map((k) =>
  modified(root + 'tools/' + k + '.mjs'),
);
const fresh = Math.max(
  ...handTools,
  ...['pack', 'palette', 'forms', 'stride', 'distance', 'fitting', 'clasp', 'articulation', 'surface', 'skeleton'].map(
    (k) => modified(`${root}tools/companions/${k}.mjs`),
  ),
);
const file = `${output}catalog.json`;
const published = modified(file);
const prior = published ? JSON.parse(read(file)) : {};
let rebuilt = false;
const catalog = {};
let baker;

function paint(dir, key, name, i) {
  const from = dir + name;
  const to = `${output + key + ['', '-n', '-orm'][i]}.png`;
  const leather = key === 'rider';
  if (
    modified(to) >=
    Math.max(
      modified(from),
      modified(import.meta.filename),
      modified(`${root}tools/companions/forms.mjs`),
      leather ? fresh : 0,
    )
  )
    return;
  const size = key in reuse ? (key === 'armour' || key === 'collar' ? 1024 : 512) : [2048, 1536, 1024][i];
  if (leather) {
    const layer = key + ['', '-n', '-orm'][i];
    save(to, stain(layer, load(from, size), size, gauntlet), size);
    return;
  }
  const params = ['-y', '-loglevel', 'error', '-i', from, '-vf', `scale=${size}:${size}:flags=lanczos`];
  execFileSync('ffmpeg', [...params, '-pix_fmt', 'rgb24', '-frames:v', '1', to], { windowsHide: true });
}

function convert(data, n, dim) {
  return Float32Array.from({ length: n * dim }, (_, i) => data.getComponent(Math.floor(i / dim), i % dim));
}

function reverse(tri) {
  const out = Uint32Array.from(tri);
  for (let i = 0; i < out.length; i += 3) [out[i], out[i + 2]] = [out[i + 2], out[i]];
  return out;
}

function channels(part) {
  const { position, normal, uv, tangent, skinIndex, skinWeight } = part.geometry.attributes;
  const n = position.count;
  const arrays = [convert(position, n, 3), convert(normal, n, 3), convert(uv, n, 2), convert(tangent, n, 4)];
  if (skinIndex) {
    const joints = convert(skinIndex, n, 4);
    const weights = convert(skinWeight, n, 4);
    arrays.push(joints.map((v, i) => v + weights[i] * 0.5));
  }
  for (const a of arrays) if (!a.every(Number.isFinite)) throw Error('Non-finite vertex stream');
  return arrays;
}

async function pack(key, dir) {
  baker ??= await import('../../../../experiments/godot-siege/baker.mjs');
  const model = await baker.parse(read(`${dir}source.glb`));
  if (model.parts.length !== 1) throw Error(`Review surfaces ${key}`);
  const [part] = model.parts;
  const mesh = part.geometry;
  if (key in reuse) {
    mesh.applyMatrix4(part.matrixWorld);
    mesh.computeBoundingBox();
    const { min, max } = mesh.boundingBox;
    const unit = 1 / Math.max(max.x - min.x, max.y - min.y, max.z - min.z);
    mesh.translate(-(max.x + min.x) * 0.5, -(max.y + min.y) * 0.5, -(max.z + min.z) * 0.5);
    mesh.scale(unit, unit, unit);
  }
  const adjust = fitRig(key, part);
  mesh.deleteAttribute('tangent');
  tangentFrame(mesh);
  const { palette, ...skin } = sample(key, model, part, adjust);
  const vectors = channels(part);
  const [near, far] = distant(key, model, part, vectors).map(reverse);
  const n = vectors[0].length / 3;
  const parts = [...vectors, near, far, palette];
  write(`${output + key}.form`, Buffer.concat(parts.map((a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength))));
  console.log(key, 'triangles', near.length / 3, far.length / 3, 'frames', skin.rows);
  return {
    n,
    near: near.length,
    far: far.length,
    stride: shapes[key]?.[6] ?? 0,
    steps: gaits[key]?.[2] ?? [],
    ...skin,
  };
}

for (const [key, path] of Object.entries(assets)) {
  const dir = `art/${path}/`;
  const files = readdirSync(dir);
  for (const [i, expr] of [/^baseColor/i, /^normal/i, /^metallicRoughness/i].entries()) {
    const map = files.find((f) => expr.test(f));
    if (!map) throw Error(`Missing ${expr} for ${key}`);
    paint(dir, key, map, i);
  }
  const date = modified(`${output + key}.form`);
  // An interrupted bake can leave a new vertex stream next to a catalog with old offsets.
  if (prior[key] && date <= published && date >= Math.max(fresh, modified(`${dir}source.glb`))) {
    catalog[key] = prior[key];
  } else {
    catalog[key] = await pack(key, dir);
    rebuilt = true;
  }
}
if (rebuilt || JSON.stringify(prior) !== JSON.stringify(catalog)) write(file, JSON.stringify(catalog));
