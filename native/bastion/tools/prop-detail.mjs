// The battlefield ground tiles and flying projectiles use tiny meshes. The lab, camps and foreground
// use separate reductions of the same Tripo tasks so individual blades, arrowheads and stones survive.
import { readFileSync as read, statSync, writeFileSync as write } from 'node:fs';
import * as T from 'three';
import { deinterleaveGeometry } from 'three/addons/utils/BufferGeometryUtils.js';
import { parse } from '../../../experiments/godot-siege/baker.mjs';
import { LAB_ROWS } from '../../../games/bastion3d/src/data/model-lab.ts';
import { flatten, save } from './mesh-file.mjs';
import { visibility } from './prop-shade.mjs';
import { reduce } from './siege-forms.mjs';
import { load, save as paint } from './trees-pixels.mjs';

const dst = 'native/bastion/out/data/';
const catalog = `${dst}prop-detail.json`;
const textures = { '': 'baseColor', '-n': 'normal', '-orm': 'metallicRoughness' };
const folders = ['ground', 'ground', 'missiles', 'relics', 'ground'];
const sizes = { siegeStone: 0.78, acidGlob: 0.78 };
const props = LAB_ROWS.flatMap(({ items, size }, i) => items.map((id) => [folders[i], id, sizes[id] ?? size]));
props.push(['camps', 'campfire', 1.75], ['camps', 'campTotem', 3], ['camps', 'campAltar', 3.6]);
props.push(['relics', 'lootChest', 0]);

function placement(g, size) {
  const matrix = new T.Matrix4();
  if (!size) return matrix;
  g.computeBoundingBox();
  const box = g.boundingBox;
  const centre = box.getCenter(new T.Vector3());
  const scale = size / Math.max(...box.getSize(new T.Vector3()).toArray());
  return matrix.makeScale(scale, scale, scale).setPosition(-centre.x * scale, -box.min.y * scale, -centre.z * scale);
}

async function mesh(file, name, size) {
  const { parts } = await parse(read(file));
  if (parts.length !== 1) throw Error(`${file} must be a single prop`);
  const part = parts[0];
  const g = part.geometry;
  deinterleaveGeometry(g);
  g.applyMatrix4(part.matrixWorld);
  const data = flatten(new T.Mesh(g), placement(g, size));
  const full = g.index.array;
  data.ao = visibility(g, full);
  const budget = Math.min(4800, Math.ceil(full.length / 18));
  const far = reduce(g, budget, full, 0.45);
  const row = save(dst, name, data, full, far);
  console.log(name, row.near / 3, row.far / 3);
  return { ...row, paint: name, relief: true, glow: 0 };
}

const time = (file) => statSync(file, { throwIfNoEntry: false })?.mtimeMs ?? 0;
const bakers = ['prop-detail', 'prop-shade', 'mesh-file', 'siege-forms', 'trees-pixels'];
const source = 'games/bastion3d/src/data/model-lab.ts';

function surfaces(src, name, pixels, side) {
  for (const [tail, map] of Object.entries(textures)) {
    const from = `${src}${map}.jpg`;
    const to = `${dst}${name}${tail}.png`;
    if (time(to) >= Math.max(time(from), pixels)) continue;
    const texels = tail === '-orm' ? 512 : tail === '-n' ? 768 : side;
    paint(to, load(from, texels), texels);
  }
}

export async function details() {
  const rows = time(catalog) ? JSON.parse(read(catalog)) : {};
  const tools = Math.max(time(source), ...bakers.map((file) => time(`native/bastion/tools/${file}.mjs`)));
  const pixels = Math.max(time('native/bastion/tools/prop-detail.mjs'), time('native/bastion/tools/trees-pixels.mjs'));
  const result = {};
  for (const [dir, id, size] of props) {
    const key = `prop-${dir}-${id}`;
    const name = `detail-${dir}-${id}`;
    const src = `art/${dir}/${id}/detail/`;
    const input = `${src}source.glb`;
    const ready = rows[key] && time(`${dst}${name}.bin`) >= Math.max(tools, time(input));
    result[key] = ready ? rows[key] : await mesh(input, name, size);
    surfaces(src, name, pixels, dir === 'camps' ? 1536 : 1024);
  }
  if (JSON.stringify(rows) !== JSON.stringify(result)) write(catalog, JSON.stringify(result));
}

if (import.meta.main) await details();
