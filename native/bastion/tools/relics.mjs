// The solid pieces of the sky forge's great moves: turned the way they are used, one metre long, with paint and normals.
// Runs with the whole bake, or alone from the repository root: node native/bastion/tools/relics.mjs
import { readFileSync as read, writeFileSync as write } from 'node:fs';
import * as T from 'three';
import { destination, emit, fine, geom, getModel, texture } from '../../../experiments/godot-siege/baker.mjs';
import { shape } from '../../../games/bastion3d/src/sky/relic-shape.ts';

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
};
export async function relics() {
  for (const [key, [triangles, cut = {}]] of Object.entries(PIECES)) {
    const { parts } = await getModel(`sky/props/${key}`);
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
    shape(geo, cut.faces, cut.keep);
    const piece = new T.Mesh(geo);
    emit(key, piece, fine(piece, triangles), 0);
    texture(`sky/props/${key}/BaseColor-0.webp`, key, 512);
    texture(`sky/props/${key}/Normal-2.webp`, `${key}-normal`, 512);
  }
}
if (process.argv[1].endsWith('relics.mjs')) {
  const dst = 'native/bastion/out/data/';
  destination(dst);
  Object.assign(geom, JSON.parse(read(`${dst}geometry.json`)));
  await relics();
  write(`${dst}geometry.json`, JSON.stringify(geom));
}
