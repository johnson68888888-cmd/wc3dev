// Fit the full cast before copying position and normal tracks to every coarser level.
import { readFileSync as read, writeFileSync as write } from 'node:fs';
import * as T from 'three';
import { ground, heightOf } from './footing.mjs';
import { drops, land } from './landing.mjs';
import { normalAt, tailor } from './tailor.mjs';

function opened(dst, name, g) {
  const mesh = read(dst + name + '.meshbin');
  const pixels = read(dst + name + '.vat');
  const vat = new Uint16Array(pixels.buffer, pixels.byteOffset, pixels.length / 2);
  const corners = new Uint32Array(mesh.buffer, mesh.byteOffset + 32 * g.n, g.index);
  const xyz = new Float32Array(mesh.buffer, mesh.byteOffset, 3 * g.n);
  const normal = new Float32Array(mesh.buffer, mesh.byteOffset + 12 * g.n, 3 * g.n);
  const uv = new Float32Array(mesh.buffer, mesh.byteOffset + 24 * g.n, 2 * g.n);
  return { g, vat, corners, uv, xyz, normal, mesh, pixels, name, stride: 4 * g.width * g.rows };
}

// Frame zero doubles as the mesh for readers without the pose shader. The last death pose places blood.
function save(dst, { g, vat, xyz, normal, name, stride, mesh, pixels }) {
  const n = new T.Vector3();
  const lies = [0, 0];
  const decoded = T.DataUtils.fromHalfFloat;
  for (let i = 0; i < g.n; i++) {
    for (let j = 0; j < 3; j++) xyz[3 * i + j] = decoded(vat[4 * i + j]);
    normalAt(vat[4 * i + 3], n).toArray(normal, i * 3);
    for (let j = 0; j < 2; j++) lies[j] += decoded(vat[59 * stride + 4 * i + 2 * j]) / g.n;
  }
  const bb = new T.Box3().setFromArray(xyz);
  Object.assign(g, { min: bb.min.toArray(), max: bb.max.toArray(), lies: lies.map((x) => +x.toFixed(3)) });
  write(dst + name + '.meshbin', mesh);
  write(dst + name + '.vat', pixels);
}

function fitEquipment(dst, body, others) {
  const art = body.name;
  const plan = drops[art];
  const h = heightOf(body);
  const moved = ground(body, others, h);
  if (plan) {
    const item = plan.part === 'main' ? body : others.find((p) => p.name === plan.part);
    if (!item) throw Error('Unknown tool on ' + art);
    land(item, plan, h, body.g);
  }
  for (const item of others) {
    const cloth = item.name === 'horde-H04-weapon1' || item.name === 'visitor-wolf-held0';
    const fitted = cloth && tailor(item.g, item.corners, item.vat);
    if (fitted || moved || item.name === plan?.part) save(dst, item);
  }
  return moved || plan?.part === 'main';
}

function fitActor(dst, unit, table) {
  const { art, gear, lord } = unit;
  const body = opened(dst, art, table[art]);
  const count = tailor(body.g, body.corners, body.vat, lord ? 0 : 60);
  if (lord) {
    if (count) save(dst, body);
    return;
  }
  const others = gear.filter((k) => table[k]?.poses >= 80).map((k) => opened(dst, k, table[k]));
  const moved = fitEquipment(dst, body, others);
  if (count || moved) save(dst, body);
}

// emit replaces the whole descriptor on rebake, so unmodified bodies never accumulate another pass.
export function sew(dst) {
  const catalog = dst + 'geometry.json';
  const table = JSON.parse(read(catalog));
  const list = read('native/bastion/data/core/units.jsonl', 'utf8').trim().split('\n').map(JSON.parse);
  let fresh = 0;
  for (const unit of list) {
    const id = unit.art;
    const g = table[id];
    if (!g || g.poses < 80 || g.fitted) continue;
    fitActor(dst, unit, table);
    g.fitted = true;
    fresh++;
  }
  if (fresh) write(catalog, JSON.stringify(table));
}
if (import.meta.main) sew(process.argv[2] ?? 'native/bastion/out/data/');
