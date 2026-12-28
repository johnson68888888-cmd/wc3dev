// Reduce the original loot chest and repaint it from six sides. The delivered low mesh keeps thousands of tiny
// texture islands, which shatter at close range. Usage: node native/bastion/tools/chest.mjs <original lootChest.glb>
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync as read, writeFileSync as write } from 'node:fs';
import * as T from 'three';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
import { getModel, parse } from '../../../experiments/godot-siege/baker.mjs';

const [source] = process.argv.slice(2);
const TRIANGLES = 1800;
const SIDE = 384;
// Steps along each side: the original is a loose shell, and this grid closes its cracks.
const GRID = 160;
const out = 'art/relics/lootChest/near/';
mkdirSync(out, { recursive: true });
await MeshoptSimplifier.ready;
const file = read(source);
const base = 28 + file.readUInt32LE(12);
const doc = JSON.parse(file.subarray(20, base - 8));
const view = doc.bufferViews[doc.images[doc.textures[0].source].bufferView];
const jpeg = file.subarray(base + (view.byteOffset ?? 0), base + (view.byteOffset ?? 0) + view.byteLength);
const PAINT = 2048;
const paint = execFileSync(
  'ffmpeg',
  [
    '-loglevel',
    'error',
    '-i',
    'pipe:0',
    '-vf',
    `scale=${PAINT}:${PAINT}`,
    '-f',
    'rawvideo',
    '-pix_fmt',
    'rgb24',
    'pipe:1',
  ],
  { input: jpeg, maxBuffer: 2 ** 26, windowsHide: true },
);
const old = new T.Box3().setFromObject((await getModel('relics/lootChest')).scene);
const raw = (await parse(file)).parts[0];
const { position, uv } = raw.geometry.attributes;
const count = position.count;
const box = new T.Box3().setFromObject(raw);
const P = new Float32Array(count * 3);
const v = new T.Vector3();
const [size, goal] = [box.getSize(new T.Vector3()), old.getSize(new T.Vector3())];
for (let i = 0; i < count; i++) {
  v.fromBufferAttribute(position, i).applyMatrix4(raw.matrixWorld).sub(box.min).divide(size);
  v.toArray(P, i * 3);
}
const full = Uint32Array.from(raw.geometry.index.array);
// Six orthographic pictures of the original: axis, sign, then the two axes across it.
const views = [0, 1, 2].flatMap((axis) =>
  [1, -1].map((sign) => ({ axis, sign, a: (axis + 1) % 3, b: (axis + 2) % 3 })),
);
const atlas = Buffer.alloc(SIDE * 3 * SIDE * 2 * 3);
for (const [k, { axis, sign, a, b }] of views.entries()) {
  const depth = new Float32Array(SIDE * SIDE).fill(-1);
  const cell = Buffer.alloc(SIDE * SIDE * 3);
  const put = (x, y, d, s, t) => {
    const at = y * SIDE + x;
    if (d <= depth[at]) return;
    depth[at] = d;
    const from = (Math.min(PAINT - 1, (t * PAINT) | 0) * PAINT + Math.min(PAINT - 1, (s * PAINT) | 0)) * 3;
    paint.copy(cell, at * 3, from, from + 3);
  };
  const far = (i) => (sign > 0 ? P[i * 3 + axis] : 1 - P[i * 3 + axis]);
  for (let i = 0; i < full.length; i += 3) {
    const t = [full[i], full[i + 1], full[i + 2]];
    const [x0, x1, x2] = t.map((j) => P[j * 3 + a] * (SIDE - 1));
    const [y0, y1, y2] = t.map((j) => P[j * 3 + b] * (SIDE - 1));
    const [d0, d1, d2] = t.map(far);
    const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
    const [l, r] = [Math.ceil(Math.min(x0, x1, x2)), Math.floor(Math.max(x0, x1, x2))];
    const [n, m] = [Math.ceil(Math.min(y0, y1, y2)), Math.floor(Math.max(y0, y1, y2))];
    for (let y = n; y <= m; y++)
      for (let x = l; x <= r; x++) {
        const w1 = ((x - x0) * (y2 - y0) - (x2 - x0) * (y - y0)) / area;
        const w2 = ((x1 - x0) * (y - y0) - (x - x0) * (y1 - y0)) / area;
        const w0 = 1 - w1 - w2;
        if (!(w0 >= -0.001 && w1 >= -0.001 && w2 >= -0.001)) continue;
        put(
          x,
          y,
          w0 * d0 + w1 * d1 + w2 * d2,
          w0 * uv.getX(t[0]) + w1 * uv.getX(t[1]) + w2 * uv.getX(t[2]),
          w0 * uv.getY(t[0]) + w1 * uv.getY(t[1]) + w2 * uv.getY(t[2]),
        );
      }
  }
  // Grow the picture past its outline, so a filtered edge never picks up black.
  for (let pass = 0; pass < 24; pass++) {
    const filled = depth.slice();
    for (let at = 0; at < depth.length; at++) {
      if (depth[at] >= 0) continue;
      const x = at % SIDE;
      const near = [x && at - 1, x < SIDE - 1 && at + 1, at - SIDE, at + SIDE].find(
        (j) => j !== false && depth[j] >= 0,
      );
      if (near === undefined) continue;
      filled[at] = 0;
      cell.copy(cell, at * 3, near * 3, near * 3 + 3);
    }
    depth.set(filled);
  }
  for (let y = 0; y < SIDE; y++)
    cell.copy(atlas, (((k / 3) | 0) * SIDE + y) * SIDE * 9 + (k % 3) * SIDE * 3, y * SIDE * 3, (y + 1) * SIDE * 3);
}
execFileSync(
  'ffmpeg',
  [
    '-loglevel',
    'error',
    '-y',
    '-f',
    'rawvideo',
    '-pix_fmt',
    'rgb24',
    '-s',
    `${SIDE * 3}x${SIDE * 2}`,
    '-i',
    'pipe:0',
    '-frames:v',
    '1',
    '-quality',
    '92',
    `${out}color.webp`,
  ],
  { input: atlas, windowsHide: true },
);
// Weld by place, so nothing but the shape limits the reduction.
const slot = new Map();
const welded = new Uint32Array(count);
for (let i = 0; i < count; i++) {
  const key = `${Math.round(P[i * 3] * GRID)},${Math.round(P[i * 3 + 1] * GRID)},${Math.round(P[i * 3 + 2] * GRID)}`;
  if (!slot.has(key)) slot.set(key, i);
  welded[i] = slot.get(key);
}
const shape = full
  .map((i) => welded[i])
  .filter((_, i, all) => {
    const [x, y, z] = [0, 1, 2].map((j) => all[i - (i % 3) + j]);
    return x !== y && y !== z && z !== x;
  });
const [low, error] = MeshoptSimplifier.simplifySloppy(shape, P, 3, null, TRIANGLES * 3, 0.1);
const [pos, nor, tex] = [[], [], []];
const c = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
const face = [];
const smooth = new Map();
const at = (i) =>
  v
    .fromArray(P, i * 3)
    .multiply(goal)
    .add(old.min);
for (let i = 0; i < low.length; i += 3) {
  for (let j = 0; j < 3; j++) c[j].copy(at(low[i + j]));
  const n = c[1].clone().sub(c[0]).cross(c[2].clone().sub(c[0]));
  face.push(n);
  for (let j = 0; j < 3; j++) {
    if (!smooth.has(low[i + j])) smooth.set(low[i + j], new T.Vector3());
    smooth.get(low[i + j]).add(n);
  }
}
for (let i = 0; i < low.length; i += 3) {
  const n = face[i / 3].clone().normalize();
  const k = views.reduce((best, w, j) => {
    const score = (w2) => n.getComponent(w2.axis) * w2.sign;
    return score(w) > score(views[best]) ? j : best;
  }, 0);
  const { a, b } = views[k];
  // The client's front faces wind the other way round.
  for (const j of [0, 2, 1]) {
    const id = low[i + j];
    pos.push(...at(id).toArray());
    const soft = smooth.get(id).clone().normalize();
    nor.push(...(soft.dot(n) > 0.6 ? soft : n).toArray());
    const [s, t] = [P[id * 3 + a], P[id * 3 + b]].map((q) => (0.5 + q * (SIDE - 1)) / SIDE);
    tex.push(((k % 3) + s) / 3, (((k / 3) | 0) + t) / 2);
  }
}
const n = pos.length / 3;
const index = Uint32Array.from({ length: n }, (_, i) => i);
write(
  `${out}mesh.bin`,
  Buffer.concat([pos, nor, tex].map((x) => Buffer.from(new Float32Array(x).buffer)).concat(Buffer.from(index.buffer))),
);
write(
  `${out}mesh.json`,
  `${JSON.stringify({ n, index: n, poses: 0, width: n, rows: 1, min: old.min.toArray(), max: old.max.toArray() })}\n`,
);
console.log('chest', n / 3, 'triangles, error', error);
