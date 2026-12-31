// The heads of the two queens. A face is a few dozen texels of the picture that a whole gown shares, so head, hair and
// crown are cut anew from the sculpture and get a 4K picture of their own, with the approved face laid on it.
// Writes art/calamity/<id>/detail/visage.glb (body on the left half of a double-wide picture, head on the right half)
// and the right half itself, visage*.jpg. Then run regal.mjs for the same ids: the lighter body has new normals.
// GLTF_TOOLS points at @gltf-transform/cli. Reads the raw meshes from D:/w3cdev-art/tripo or RAW_ART.
import { sharp } from '../../../games/bastion3d/tools/characters/deps.mjs';
import { byte, gutter, SIDE, TASKS } from './regal.mjs';
import { laidOn, step, stuff } from './regal-grade.mjs';
import { raster, shapes, softened } from './regal-mesh.mjs';
import { read } from './regal-read.mjs';
import { bound } from './visage-bind.mjs';
import { charts, sheet } from './visage-chart.mjs';
import { likeness } from './visage-face.mjs';
import { nearest } from './visage-find.mjs';
import { packed, parted, rows } from './visage-mesh.mjs';
import { FLESH, made, RUBY, tones } from './visage-stuff.mjs';

const RAW = `${process.env.RAW_ART ?? 'D:/w3cdev-art'}/tripo/`;
/**
 * low: where the head begins. nose: the middle of the face, up and across. Metal is what is painted `dark` (below and
 * above the height `tall`), and up there also what is `warm` or in `grains`. rings: from and to which height, and
 * between which sides, an earring hangs. chain: the jewel on her brow, whose last part is a stone. hair, crown: their
 * colours from fold to edge. many: the triangles of the hair.
 */
const HEADS = {
  V12: {
    low: 0.205,
    nose: [0.3045, 0.0105],
    dark: [
      [0.65, 0.58],
      [0.64, 0.58],
    ],
    warm: [0.017, 0.028],
    grains: [0.018, 0.034],
    rings: [
      [0.262, 0.294, -0.0185, -0.0095],
      [0.241, 0.272, 0.031, 0.0385],
    ],
    chain: { from: [0.3282, 0.0216], to: [0.3177, 0.0198], wide: 0.0005, drop: 0.74, proud: -1 },
    tall: 0.3,
    hair: '#544a50 #948a8d #c9c1bf #e9e3df #fbf8f5',
    many: 19000,
    crown: '#23150c #6b4e2a #b8945a #e8cd96 #fff6da',
  },
  V13: {
    low: 0.2,
    nose: [0.3175, 0.0065],
    dark: [
      [0.67, 0.59],
      [0.74, 0.68],
    ],
    warm: [0.044, 0.053],
    grains: [0.045, 0.07],
    rings: [
      [0.264, 0.31, -0.0232, -0.0178],
      [0.262, 0.286, 0.0245, 0.0295],
    ],
    chain: { from: [0.342, 0.0143], to: [0.3258, 0.0114], wide: 0.0017, drop: 0.55, proud: 0.12 },
    tall: 0.3,
    hair: '#3a3237 #7a7074 #ada3a3 #d2cac7 #efe9e5',
    many: 26000,
    crown: '#241210 #5f3c26 #a27646 #d8ae6c #fbe6b4',
  },
};
const ASIDE = 0.085;
const BUDGET = { first: 900000, body: 32000, face: 8000 };
const stuffs = ({ hair, crown }) => [
  stuff(hair, 0.38, 1, 0.1, [0.56, 0.3], 0, { edge: 0.3, fold: 0.2, deep: 0.6 }),
  stuff('#b98d86 #dcbcb3 #edd8d1 #f2e4de #f7ece7', 0.42, 1, 0.04, [0.5, 0.42], 0, {
    edge: 0.02,
    fold: 0.04,
    deep: 0.3,
  }),
  stuff(crown, 0.2, 0.86, 0.1, [0.5, 0.2], 0.95, { edge: 0.34, fold: 0.22, deep: 0.38 }),
  stuff('#1a0206 #5c0512 #9c0f20 #d02a38 #ff8a86', 0.3, 0.95, 0.1, [0.2, 0.08], 0.1, {
    edge: 0.12,
    fold: 0.2,
    deep: 0.3,
  }),
];

function cut(raw, { low, nose, many }) {
  const parts = parted(
    raw,
    (x, y, z) => {
      if (y < low || Math.abs(z) > ASIDE) return 'body';
      return x > 0.03 && Math.abs(z - nose[1]) < 0.032 && Math.abs(y - nose[0]) < 0.034 ? 'face' : 'hair';
    },
    { ...BUDGET, hair: many },
  );
  const body = packed(parts.body);
  const head = packed(Uint32Array.from([...parts.hair, ...parts.face]));
  return { body, head };
}
const together = (m) => Float32Array.from({ length: 3 * m.x.length }, (_, i) => [m.x, m.y, m.z][i % 3][(i / 3) | 0]);
async function flat(raw, { ids, index }, { nose }) {
  const own = rows(raw, ids);
  const at = together(own);
  let tip = 0;
  for (let i = 0; i < ids.length; i++)
    if (Math.hypot(own.y[i] - nose[0], own.z[i] - nose[1]) < 0.02 && own.x[i] > own.x[tip]) tip = i;
  const face = sheet(at, index, { nose: [own.x[tip], own.y[tip], own.z[tip]], size: 0.09 });
  const c = await charts(at, index, face, SIDE);
  return {
    ...rows(
      raw,
      Uint32Array.from(c.from, (i) => ids[i]),
    ),
    u: c.u,
    v: c.v,
    index: c.index,
    ids: c.from.map((i) => ids[i]),
  };
}

/** Everything the sculpture tells the texels of the head. */
function told(head, dense, colours, stuffOf) {
  const n = SIDE * SIDE;
  const s = { shade: new Uint8Array(n), fine: new Int8Array(n), broad: new Int8Array(n), filled: new Uint8Array(n) };
  const paint = Buffer.alloc(3 * n, 128);
  const bumps = Buffer.alloc(3 * n, 128);
  const orm = Buffer.alloc(3 * n, 150);
  const kinds = [0, 1, 2, 3].map(() => new Uint8Array(n));
  const old = new Float32Array(2 * n);
  const place = new Float32Array(3 * n);
  const find = nearest(dense);
  const v = dense.values;
  raster(
    head,
    SIDE,
    (i, a, b, c, j, k, l, frame) => {
      const at = (row) => row[a] * j + row[b] * k + row[c] * l;
      const p = [at(head.x), at(head.y), at(head.z)];
      const f = frame(at(head.nx), at(head.ny), at(head.nz));
      if (!f) return;
      const hit = find(p, f);
      if (!hit) return;
      const [ids, w] = hit;
      const of = (row) => row[ids[0]] * w[0] + row[ids[1]] * w[1] + row[ids[2]] * w[2];
      const own = [of(dense.nx), of(dense.ny), of(dense.nz)];
      const facing = f[0] * own[0] + f[1] * own[1] + f[2] * own[2];
      const [nx, ny, nz] = facing < 0 ? own.map((q) => -q) : own;
      const up = Math.max(0.2, Math.abs(facing));
      const side = f[3] * nx + f[4] * ny + f[5] * nz;
      const along = f[6] * nx + f[7] * ny + f[8] * nz;
      const m = 127.5 / Math.hypot(side, along, up);
      bumps[3 * i] = byte(side * m + 127.5);
      bumps[3 * i + 1] = byte(along * m + 127.5);
      bumps[3 * i + 2] = byte(up * m + 127.5);
      for (let q = 0; q < 3; q++) paint[3 * i + q] = byte(255 * of(colours[q]));
      for (let q = 0; q < 4; q++) kinds[q][i] = byte(255 * of(stuffOf[q]));
      s.shade[i] = byte(255 * of(v.shade));
      s.fine[i] = Math.max(-127, Math.min(127, 127 * of(v.fine)));
      s.broad[i] = Math.max(-127, Math.min(127, 127 * of(v.broad)));
      s.filled[i] = 1;
      old[2 * i] = dense.u[ids[0]];
      old[2 * i + 1] = dense.v[ids[0]];
      place.set(p, 3 * i);
    },
    1,
  );
  return { ...s, paint, bumps, orm, kinds, old, place };
}
/** Lays the approved face on the skin, wet eyes and lips included. */
function madeUp(t, face, { nose }) {
  const { paint, orm, place, filled } = t;
  for (let i = 0; i < filled.length; i++) {
    if (!filled[i] || place[3 * i] < 0.035) continue;
    const [y, z] = [place[3 * i + 1], place[3 * i + 2]];
    if (Math.hypot(y - nose[0], z - nose[1]) > 0.045) continue;
    const spot = face(z, y);
    if (!spot) continue;
    // Never on the hair that falls over an eye or the jewel on her brow.
    const share = spot.share * Math.min(1, (t.kinds[FLESH][i] + 2 * t.kinds[RUBY][i]) / 200);
    const sky = 0.75 + (0.25 * t.shade[i]) / 255;
    for (let c = 0; c < 3; c++)
      paint[3 * i + c] = byte(paint[3 * i + c] + (spot.colour[c] * sky - paint[3 * i + c]) * share);
    const gloss = orm[3 * i + 1] / 255;
    orm[3 * i + 1] = byte(255 * (gloss + (0.12 - gloss) * spot.wet * share + (0.3 - gloss) * spot.lip * 0.9));
  }
}
/** Close to the cut the head wears the paint of the body, so nobody sees where one ends. */
async function joined(t, id, { low }) {
  const read = async (tail) =>
    sharp(`art/calamity/${id}/detail/pigment${tail}.jpg`)
      .resize(SIDE, SIDE)
      .removeAlpha()
      .toColourspace('srgb')
      .raw()
      .toBuffer();
  const [paint, orm] = await Promise.all([read(''), read('-orm')]);
  for (let i = 0; i < t.filled.length; i++) {
    if (!t.filled[i]) continue;
    const off = Math.min(t.place[3 * i + 1] - low, ASIDE - Math.abs(t.place[3 * i + 2]));
    const share = 1 - step(0.001, 0.016, off);
    if (share <= 0) continue;
    const from = Math.floor(t.old[2 * i + 1] * SIDE) * SIDE + Math.floor(t.old[2 * i] * SIDE);
    for (let c = 0; c < 3; c++) {
      t.paint[3 * i + c] += (paint[3 * from + c] - t.paint[3 * i + c]) * share;
      t.orm[3 * i + c] += (orm[3 * from + c] - t.orm[3 * i + c]) * share;
    }
  }
}
async function bake(id) {
  const t = performance.now();
  const say = (what) => console.log(id, what, Math.round((performance.now() - t) / 1000));
  const rules = HEADS[id];
  const first = read(`${RAW}${TASKS[id]}/model.glb`);
  const raw = softened(first, 4);
  const { body, head: top } = cut(raw, rules);
  const lower = { ...rows(raw, body.ids), index: body.index, ids: body.ids };
  lower.u = Float32Array.from(body.ids, (i) => raw.u[i]);
  lower.v = Float32Array.from(body.ids, (i) => raw.v[i]);
  const head = await flat(raw, top, rules);
  const halves = [
    { ...lower, u: lower.u.map((u) => u / 2) },
    { ...head, u: head.u.map((u) => 0.5 + u / 2) },
  ];
  const dir = `art/calamity/${id}/`;
  await bound(`${dir}detail/bind.glb`, `${dir}detail/visage.glb`, raw, halves);
  say('bound');
  const dense = softened(first, 2);
  shapes(dense, 1);
  const { near, far } = await tones(dense);
  const kinds = made(dense, far, rules);
  say('read');
  const all = told(head, dense, near, kinds);
  say('told');
  const mix = (_r, _g, _b, _l, w, _f, _h, i) => {
    for (let k = 0; k < 4; k++) w[k] = all.kinds[k][i] / 255;
  };
  laidOn({ stuffs: stuffs(rules), pick: mix }, all.paint, all.orm, all);
  madeUp(all, await likeness(id), rules);
  await joined(all, id, rules);
  const pictures = [
    ['', all.paint, SIDE],
    ['-n', all.bumps, SIDE],
    ['-orm', all.orm, SIDE / 2],
  ];
  for (const [, data] of pictures) gutter(data, 3, Uint8Array.from(all.filled), 10);
  await Promise.all(
    pictures.map(([tail, data, size]) =>
      sharp(data, { raw: { width: SIDE, height: SIDE, channels: 3 } })
        .resize(size)
        .jpeg({ quality: 90, chromaSubsampling: '4:4:4', mozjpeg: true })
        .toFile(`art/calamity/${id}/detail/visage${tail}.jpg`),
    ),
  );
  say('painted');
}
for (const id of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(HEADS)) await bake(id);
