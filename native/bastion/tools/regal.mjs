// The skins of the calamities, at 4K. Each of them stands on the field alone, so it earns its own bake: the form of
// the five million triangles Tripo sculpted goes into relief, shade and worn edges on the atlas the game body shares,
// and the washed-out colour is brought back to the approved picture.
// Name the bodies to bake, or none for all. GLTF_TOOLS points at @gltf-transform/cli. Reads the raw meshes from
// D:/w3cdev-art/tripo or RAW_ART and writes the pigment pictures of art/calamity.
import { mkdirSync, statSync } from 'node:fs';
import { sharp } from '../../../games/bastion3d/tools/characters/deps.mjs';
import { grade } from './regal-grade.mjs';
import { raster, shapes } from './regal-mesh.mjs';
import { read } from './regal-read.mjs';

const RAW = `${process.env.RAW_ART ?? 'D:/w3cdev-art'}/tripo/`;
export const SIDE = 4096;
/** The Tripo task each body came from. The matriarch's raw mesh was not kept: her own body stands in. */
export const TASKS = {
  K24: '01a2a0fd-a591-76c4-b764-ac4b5861a13f',
  M33: null,
  N01: '01a2a0b7-57a2-74d1-94e2-8e4eded25a59',
  N02: '01a2a0b7-7294-7d72-a0ed-fa6e8c91d151',
  R01: '01a2a0b7-bfb7-7bb3-b683-2c3e1893f224',
  V12: '01a2a0b6-585a-779c-bd05-6782384ac86f',
  V13: '01a2a0b8-9410-7e3e-8541-660001547d04',
};
const dir = (key) => `art/calamity/${key}/`;
const exists = (f) => statSync(f, { throwIfNoEntry: false });
async function pixels(file, channels = 3) {
  return sharp(file)
    .resize(SIDE, SIDE, { kernel: 'cubic' })
    .removeAlpha()
    .toColourspace('srgb')
    .raw()
    .toBuffer()
    .then((b) => {
      if (b.length !== SIDE * SIDE * channels) throw Error(`Unexpected channels in ${file}`);
      return b;
    });
}
const NEAR = [-1, 1, -SIDE, SIDE];
const inside = (i) => i > SIDE && i < SIDE * SIDE - SIDE;
/** Gives texel `i` the mean colour of its filled neighbours, if it has any. */
function lend(data, channels, filled, i) {
  const from = NEAR.filter((d) => filled[i + d]);
  for (let c = 0; from.length && c < channels; c++)
    data[i * channels + c] = Math.round(from.reduce((sum, d) => sum + data[(i + d) * channels + c], 0) / from.length);
  return from.length > 0;
}
/** Carries the colour of the charts a few texels over their borders, so no mip level bleeds the background in. */
export function gutter(data, channels, filled, rounds) {
  const open = (i) => inside(i) && !filled[i];
  let edge = [];
  for (let i = SIDE; i < filled.length - SIDE; i++) if (!filled[i] && NEAR.some((d) => filled[i + d])) edge.push(i);
  for (let r = 0; r < rounds; r++) {
    const done = edge.filter((i) => !filled[i] && lend(data, channels, filled, i));
    for (const i of done) filled[i] = 1;
    edge = done.flatMap((i) => NEAR.map((d) => i + d).filter(open));
  }
}
export const byte = (x) => Math.max(0, Math.min(255, Math.round(x)));
const TINY = 1e-9;
/** What the sculpture gives each texel: its normal in the space of the body, shade, and how proud or sunk it is. */
function sculpture(body, bumps) {
  const n = SIDE * SIDE;
  const field = new Int8Array(3 * n);
  const shade = new Uint8Array(n);
  const fine = new Int8Array(n);
  const broad = new Int8Array(n);
  const filled = new Uint8Array(n);
  const v = body.values;
  raster(body, SIDE, (i, a, b, c, j, k, l, frame) => {
    const at = (row) => row[a] * j + row[b] * k + row[c] * l;
    const [nx, ny, nz] = [at(body.nx), at(body.ny), at(body.nz)];
    const x = (bumps[3 * i] / 127.5 - 1) * 1.15;
    const y = (bumps[3 * i + 1] / 127.5 - 1) * 1.15;
    const z = bumps[3 * i + 2] / 127.5 - 1;
    const f = frame(nx, ny, nz);
    if (!f) return;
    const p = f[3] * x + f[6] * y + f[0] * z;
    const q = f[4] * x + f[7] * y + f[1] * z;
    const r = f[5] * x + f[8] * y + f[2] * z;
    const s = 127 / Math.max(TINY, Math.hypot(p, q, r));
    field[3 * i] = p * s;
    field[3 * i + 1] = q * s;
    field[3 * i + 2] = r * s;
    shade[i] = byte(255 * at(v.shade));
    fine[i] = Math.max(-127, Math.min(127, 127 * at(v.fine)));
    broad[i] = Math.max(-127, Math.min(127, 127 * at(v.broad)));
    filled[i] = 1;
  });
  return { field, shade, fine, broad, filled };
}
/** The body as the game has it. A queen's shares its picture with her head (visage.mjs), which bakes its own half. */
function lighter(key) {
  const own = `${dir(key)}detail/visage.glb`;
  if (!exists(own)) return read(`${dir(key)}source.glb`);
  const m = read(own);
  const mine = m.u.map((u) => u * 2);
  m.index = m.index.filter((_, i) => [0, 1, 2].every((k) => mine[m.index[i - (i % 3) + k]] <= 1));
  m.u = mine;
  return m;
}
async function bake(key) {
  const t = performance.now();
  const task = TASKS[key];
  const low = lighter(key);
  const high = task ? read(`${RAW + task}/model.glb`) : read(`${dir(key)}source.glb`);
  shapes(high, task ? 1 : 0);
  const [paint, orm, bumps, own] = await Promise.all([
    pixels(high.picture('baseColor')),
    pixels(high.picture('orm')),
    pixels(high.picture('normal')),
    pixels(`${dir(key)}normal.png`),
  ]);
  const s = sculpture(high, bumps);
  // The relief of the sculpture as the lighter body needs it. Where the two part, its own map stays.
  low.ownNormals();
  raster(low, SIDE, (i, a, b, c, j, k, l, frame) => {
    if (!s.filled[i]) return;
    const at = (row) => row[a] * j + row[b] * k + row[c] * l;
    const f = frame(at(low.nx), at(low.ny), at(low.nz));
    if (!f) return;
    const [p, q, r] = [s.field[3 * i], s.field[3 * i + 1], s.field[3 * i + 2]];
    const h = (f[0] * p + f[1] * q + f[2] * r) / 127;
    if (h < 0.25) return;
    const u = (f[3] * p + f[4] * q + f[5] * r) / 127;
    const w = (f[6] * p + f[7] * q + f[8] * r) / 127;
    const m = 127.5 / Math.hypot(u, w, h);
    own[3 * i] = byte(u * m + 127.5);
    own[3 * i + 1] = byte(w * m + 127.5);
    own[3 * i + 2] = byte(h * m + 127.5);
  });
  grade(key, paint, orm, s);
  const raw = { raw: { width: SIDE, height: SIDE, channels: 3 } };
  const seen = () => Uint8Array.from(s.filled);
  gutter(paint, 3, seen(), 10);
  gutter(orm, 3, seen(), 10);
  gutter(own, 3, seen(), 10);
  const out = `${dir(key)}detail/pigment`;
  mkdirSync(`${dir(key)}detail`, { recursive: true });
  const jpg = { quality: 88, chromaSubsampling: '4:4:4', mozjpeg: true };
  await Promise.all([
    sharp(paint, raw).jpeg(jpg).toFile(`${out}.jpg`),
    sharp(own, raw).jpeg(jpg).toFile(`${out}-n.jpg`),
    sharp(orm, raw)
      .resize(SIDE / 2)
      .jpeg(jpg)
      .toFile(`${out}-orm.jpg`),
  ]);
  console.log(key, 'triangles', high.index.length / 3, 'seconds', Math.round((performance.now() - t) / 1000));
}
const named = process.argv.slice(2);
for (const key of import.meta.main ? (named.length ? named : Object.keys(TASKS)) : []) {
  if (TASKS[key] && !exists(RAW + TASKS[key])) throw Error(`The raw mesh of ${key} is not here`);
  await bake(key);
}
