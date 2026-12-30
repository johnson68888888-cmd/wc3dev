// The director has its own pack. Keep its buildings and troops out of the human upgrade ladders.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import * as T from 'three';
import { COLONY, PACKED_FOR } from '../../games/bastion3d/src/data/horde-sites.ts';
import { dressedModel } from '../../native/bastion/tools/bind.mjs';
import { skin } from '../../native/bastion/tools/skins.mjs';
import { distant, replaceSurface } from '../../native/bastion/tools/surfaces.mjs';
import { destination, emit, fine, geom, getModel, rough, sample, texture } from './baker.mjs';

const dst = 'native/bastion/out/data/';
mkdirSync(dst, { recursive: true });
destination(dst);
for (const key of ['colony', 'ward'])
  copyFileSync(`games/bastion3d/src/assets/icons/2x/${key}.webp`, `${dst}${key}.webp`);
const works = {};
const lots = readFileSync('native/bastion/data/core/buildings.jsonl', 'utf8').trim().split('\n').map(JSON.parse);
const tracks = JSON.parse(readFileSync('games/bastion3d/src/data/legion-tracks.json', 'utf8'));
const rules = readFileSync('native/bastion/data/core/rules.jsonl', 'utf8').trim().split('\n').map(JSON.parse);
const seal = rules.find((row) => row.key === 'core:unsealed').value.seal;
const nests = Object.fromEntries(
  seal.sites.map((row, i) => [row.site.slice(5), { ...row, file: 'calamity/B' + String(i + 1).padStart(2, '0') }]),
);
const buildings = ['hive', 'nest', 'totem', 'pool', 'pit', 'spike'];
// The first works of the camp have surfaces of their own here (pigment.mjs). The others share those of the finished
// building in colony.json, which takes over once they stand.
const first = ['R01', 'R02', 'R03', 'R04', 'S01', 'S03', 'T03'];
const camp = [...first, ...Object.keys(COLONY).filter((key) => !first.includes(key))];
/** Metres per metre of a model that was packed for its ground, or 0 where it has to be fitted: a workshop. */
const authored = (key, lot) => (key[0] === 'D' ? 1 : PACKED_FOR[key] ? lot.width / PACKED_FOR[key] : 0);
function attribute(a) {
  return Float32Array.from({ length: a.count * a.itemSize }, (_, i) =>
    a.getComponent(Math.floor(i / a.itemSize), i % a.itemSize),
  );
}
function winding(a) {
  return Uint32Array.from(a, (_, i) => a[i + [0, 1, -1][i % 3]]);
}
function transform(part, key, host, lot) {
  // Quantised GLB attributes cannot hold metres after applying the world transform.
  const g = part.geometry.clone();
  for (const [name, a] of Object.entries(g.attributes)) {
    g.setAttribute(name, new T.BufferAttribute(attribute(a), a.itemSize));
  }
  g.applyMatrix4(part.matrixWorld);
  // The five nests already face +Z. Their models are authored about the
  // door axis. Keep the local origin in place when matching the footprint.
  const nest = nests[key];
  if (nest) {
    g.scale(nest.scale, nest.scale, nest.scale);
    g.translate(0, -0.1 * nest.scale, lot.depth / 2 - nest.front * nest.scale);
    return g;
  }
  // Walls, gates and towers lie along their ground as they were made. The rest leave their gate to one side.
  if (host && key[0] !== 'D') g.rotateY(-Math.PI / 2);
  g.computeBoundingBox();
  const bounds = g.boundingBox;
  const size = bounds.getSize(new T.Vector3());
  const origin = bounds.getCenter(new T.Vector3());
  const packed = host && authored(key, lot);
  if (host && !packed) g.translate(-origin.x, -bounds.min.y, -origin.z);
  const k = packed || Math.min(lot.width / size.x, lot.depth / size.z);
  g.scale(k, k, k);
  return g;
}
function material(file, mesh, host, key) {
  if (host) {
    geom[mesh] = {};
    if (!skin(file, mesh, dst)) throw Error(`Missing materials ${key}`);
    delete geom[mesh];
  } else {
    texture(`${file}/BaseColor-0.webp`, mesh, 2048);
    for (const layer of ['Normal-2.webp', 'MetallicRoughness-1.webp']) {
      copyFileSync(`art/${file}/${layer}`, dst + mesh + layer);
    }
  }
}
async function site(key) {
  const lot = lots.find((row) => row.key === `core:${key}`);
  const host = !buildings.includes(key);
  const file = nests[key]?.file ?? (host ? 'legion/' : 'buildings/') + key;
  const model = await getModel(file);
  if (model.parts.length !== 1) throw Error(`${key} needs another part`);
  const part = model.parts[0];
  const changed = host && (await replaceSurface(file, part));
  const g = transform(part, key, host, lot);
  const { position, normal, tangent, uv, color } = g.attributes;
  // The web pit's central blood surface sits just above its rim (building-flow.ts).
  if (key === 'pit') {
    for (let i = 0; i < position.count; i++) {
      const radius = Math.hypot(position.getX(i), position.getZ(i));
      const y = position.getY(i);
      position.setY(i, y + (1 - T.MathUtils.smoothstep(radius, 0.69, 0.96)) * Math.max(0, 0.088 - y) * 0.97);
    }
  }
  const n = position.count;
  const shade = Float32Array.from({ length: n }, (_, i) => (host ? 1 : color.getX(i)));
  const near = winding(g.index.array);
  const far = winding(changed ? distant(g, 3200) : fine(part, 3200));
  const mesh = `director-${key}`;
  const parts = [attribute(position), attribute(normal), attribute(tangent), attribute(uv), shade, near, far];
  if (!near.length || !far.length || parts.some((a) => !a.every(Number.isFinite))) throw Error(`Invalid mesh ${key}`);
  writeFileSync(`${dst + mesh}.bin`, Buffer.concat(parts.map((a) => Buffer.from(a.buffer))));
  const paint = key in COLONY && !first.includes(key) ? `colony-${key}` : mesh;
  if (paint === mesh) material(file, mesh, host, key);
  const traits = { finish: -1, port: 1, rank: 0, recess: 0, active: 1 };
  g.computeBoundingBox();
  const top = g.boundingBox.max.y;
  if (Math.abs(top - lot.height) > lot.height * 0.9) throw Error(`Wrong scale ${key}`);
  works[key] = [{ mesh, paint, n, top, near: near.length, far: far.length, traits, compressed: host }];
  console.log(key, n, near.length / 3, far.length / 3, top);
}
for (const key of [...buildings, ...camp, ...Object.keys(nests)]) await site(key);
for (const key of ['S02', 'S04']) {
  const model = await dressedModel(`legion/${key}`);
  const part = model.parts[0];
  const track = tracks.find((row) => row.id === key);
  model.scene.scale.setScalar(track.height / model.scene.userData.rigHeight);
  model.scene.rotation.y = -Math.PI / 2;
  const clips = ['Walk', 'Attack', 'Death', 'Idle', 'Cast'];
  if (clips.some((key) => !model.animations.find((a) => a.name === key))) throw Error(`Missing motion ${key}`);
  for (const [suffix, indices] of [
    ['', fine(part, 5400)],
    ['-mass', rough(part, 1050)],
    ['-horizon', rough(part, 260)],
  ]) {
    emit(key + suffix, part, indices, clips.length * 20, (cb) => sample(model, clips, 20, cb));
  }
  if (!skin(`legion/${key}`, key, dst)) throw Error(`Missing paint ${key}`);
}
writeFileSync(`${dst}director.json`, JSON.stringify({ works, troops: geom }));
