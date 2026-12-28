// The solid pieces of the sky forge's great moves: turned the way they are used, one metre long, with paint and
// normals. Runs with the whole bake, or alone from the repository root: node native/bastion/tools/relics.mjs
import { readFileSync as read, writeFileSync as write } from 'node:fs';
import * as T from 'three';
import { destination, emit, fine, geom, getModel, texture } from '../../../experiments/godot-siege/baker.mjs';
import { shape, upright } from '../../../games/bastion3d/src/sky/relic-shape.ts';
import { skin } from './skins.mjs';

const CRUST = [
  [0, 1, 0],
  [0, 0, -1],
];
/** Triangles of each, and how it is turned or cut (games/bastion3d/src/sky/relics.ts). */
const PIECES = {
  judgeFeather: [1200],
  starCrystal: [1000],
  starCore: [1500],
  tornBoulder: [2400],
  voltSpire: [1400],
  wingBlade: [2400, { keep: (_x, y) => y > -0.24 }],
  cannonRing: [
    9000,
    {
      faces: [
        [1, 0, 0],
        [0, 1, 0],
      ],
    },
  ],
  // Modelled aslant: its long way becomes the way up.
  verdictBlade: [5000, { slant: true }],
  starClaw: [
    5000,
    {
      faces: [
        [0, -0.4, -0.92],
        [0, 0.92, -0.4],
      ],
    },
  ],
  // A block of the crust with its paving in front, planed down to a plate, and the same whole with its paving on top.
  crustSlab: [1400, { faces: CRUST, thin: 0.32 }],
  crustBlock: [1400, { faces: CRUST, thin: 0.58, file: 'crustSlab' }],
};
/** What floats beside the arcane court, its size as modelled, with triangles of each. */
const WARES = { W02: 6000, W05: 5000, W10: 4000, W11: 5000 };
async function plain(file, key, triangles, dst) {
  const { parts } = await getModel(file);
  emit(key, parts[0], fine(parts[0], triangles), 0);
  if (dst) skin(file, key, dst);
}
export async function relics(dst) {
  await plain('relics/iceShard', 'iceShard', 1200);
  for (const [id, triangles] of Object.entries(WARES)) await plain(`arcane/${id}`, id, triangles, dst);
  for (const [key, [triangles, cut = {}]] of Object.entries(PIECES)) {
    const file = cut.file ?? key;
    const { parts } = await getModel(`sky/props/${file}`);
    const from = parts[0].geometry;
    const geo = new T.BufferGeometry();
    // Whole metres first: the file stores them packed.
    const plain = (name, n) => {
      const a = from.attributes[name];
      const out = Float32Array.from({ length: a.count * n }, (_, i) => a.getComponent((i / n) | 0, i % n));
      geo.setAttribute(name, new T.BufferAttribute(out, n));
    };
    plain('position', 3);
    plain('normal', 3);
    plain('uv', 2);
    geo.setIndex(from.index);
    geo.applyMatrix4(parts[0].matrixWorld);
    geo.center();
    if (cut.slant) upright(geo);
    shape(geo, cut.faces, cut.keep);
    if (cut.thin) geo.scale(1, 1, cut.thin);
    const piece = new T.Mesh(geo);
    emit(key, piece, fine(piece, triangles), 0);
    if (file !== key) continue;
    const wide = key === 'verdictBlade' ? 1024 : 512;
    texture(`sky/props/${key}/BaseColor-0.webp`, key, wide);
    texture(`sky/props/${key}/Normal-2.webp`, `${key}-normal`, wide);
  }
}
if (process.argv[1].endsWith('relics.mjs')) {
  const dst = 'native/bastion/out/data/';
  destination(dst);
  Object.assign(geom, JSON.parse(read(`${dst}geometry.json`)));
  await relics(dst);
  write(`${dst}geometry.json`, JSON.stringify(geom));
}
