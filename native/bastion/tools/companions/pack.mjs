// Convert each ordinary glTF to a pooled skin, two index ranges and a small bone palette for Godot.
import { execFileSync } from 'node:child_process';
import { readFileSync as read, readdirSync, statSync, writeFileSync as write } from 'node:fs';
import { distant } from './distance.mjs';
import { forms, reuse, shapes } from './forms.mjs';
import { sample } from './palette.mjs';
import { gaits } from './stride.mjs';

const root = 'native/bastion/';
const output = `${root}out/data/rite-`;
const assets = { ...Object.fromEntries(Object.keys(forms).map((k) => [k, `rites/${k}`])), ...reuse };
const modified = (f) => statSync(f, { throwIfNoEntry: false })?.mtimeMs ?? 0;
const fresh = Math.max(
  ...['pack', 'palette', 'forms', 'stride', 'distance'].map((k) => modified(`${root}tools/companions/${k}.mjs`)),
);
const file = `${output}catalog.json`;
const prior = modified(file) ? JSON.parse(read(file)) : {};
const catalog = {};
let baker;

function paint(dir, key, name, i) {
  const from = dir + name;
  const to = `${output + key + ['', '-n', '-orm'][i]}.png`;
  if (modified(to) >= Math.max(modified(from), modified(import.meta.filename))) return;
  const size = key in reuse ? 512 : [2048, 1536, 1024][i];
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
  if (!mesh.attributes.tangent) mesh.computeTangents();
  const { palette, ...skin } = sample(key, model, part);
  const n = mesh.attributes.position.count;
  const near = reverse(mesh.index.array);
  const vectors = channels(part);
  const far = reverse(distant(key, model, part, vectors));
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
  catalog[key] =
    prior[key] && date >= Math.max(fresh, modified(`${dir}source.glb`)) ? prior[key] : await pack(key, dir);
}
if (JSON.stringify(prior) !== JSON.stringify(catalog)) write(file, JSON.stringify(catalog));
