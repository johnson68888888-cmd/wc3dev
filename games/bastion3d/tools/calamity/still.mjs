// Brings the calamities' unmoving pieces into the game: their nests and their weapons, in metres, standing on the
// ground. Usage (GLTF_TOOLS and KTX_CLI set): node tools/calamity/still.mjs <delivery> <rigged> [ID ...]
import fs from 'node:fs';
import path from 'node:path';
import { Matrix4, Vector3 } from 'three';
import { req } from '../characters/deps.mjs';
import { toKtx2 } from '../ktx2.mjs';
import { coarse, io, layout, MeshoptEncoder } from '../pack-kit.mjs';
import { at, reduce } from './kit.mjs';

const { reorder, dequantize, prune } = req('@gltf-transform/functions');
const [delivery, rigged, ...only] = process.argv.slice(2);
/** The crystal that floats over the fallen emperor's nest, by the art's place. */
const inCrystal = (x, y, z) => y > -0.062 && Math.abs(x + 0.065) < 0.062 && Math.abs(z) < (y > 0.25 ? 0.02 : 0.06);
/** The front of the retinue's coffin, which falls open. */
const inLid = (x) => x > 0.098;
/** `size`: metres to one unit of the art; `turn`: how far the art's front is from +z, in degrees; `far`: its shadow;
 *  `only`: which part of the art, `less`: which part not; `zero`: the art's height that comes to stand at 0, its
 *  lowest point if not given. */
const STILLS = {
  B01: { from: 'B01-citadel', size: 55, turn: 90, triangles: 80000, far: 9000 },
  B02: { from: 'B02-eclipse', size: 45, turn: 90, triangles: 80000, far: 9000, only: (...p) => !inCrystal(...p) },
  // its crystal, standing on its own foot in the middle
  C02: { from: 'B02-eclipse', size: 45, turn: 90, triangles: 6000, far: 1500, only: inCrystal, ahead: -0.065 },
  // his sword, held at 0 and pointing up
  W03: { from: 'W03-eclipse', size: 14.3, turn: 0, triangles: 14000, far: 2500, zero: -0.245 },
  B03: { from: 'B03-widow', size: 75, turn: 90, triangles: 90000, far: 10000 },
  // her umbrella, held at 0 and pointing up
  W14: { from: 'W14-widow', size: 11, turn: 0, triangles: 14000, far: 2500, zero: -0.36 },
  // the blood sword she sets in her palm, held at 0 and pointing up
  W15: { from: 'W15-widow', size: 17.5, turn: 0, triangles: 12000, far: 2000, zero: -0.27 },
  // her retinue's coffin and its lid, sword and scythe
  R23: { from: 'R23-retinue', size: 8.8, turn: 90, triangles: 10000, far: 2000, less: inLid },
  C23: { from: 'R23-retinue', size: 8.8, turn: 90, triangles: 5000, far: 900, only: inLid },
  R24: { from: 'R24-retinue', size: 5.3, turn: 0, triangles: 5000, far: 1200, zero: -0.28 },
  R26: { from: 'R26-retinue', size: 8, turn: 180, triangles: 7000, far: 1500, zero: -0.1, aside: 0.11 },
  B04: { from: 'B04-matron', size: 36, turn: 90, triangles: 60000, far: 9000 },
  // the furnace the god-body breaks out of, its mouth in the middle
  B05: { from: 'B05-engine', size: 64, turn: 90, triangles: 90000, far: 9000, aside: -0.022 },
};
const attrs = { POSITION: 3, NORMAL: 3, TEXCOORD_0: 2 };
const GAME = at('src/assets/calamity/');

/** Keeps the triangles that lie wholly in `part`, or all but those. */
function keep(doc, prim, part, all) {
  const P = prim.getAttribute('POSITION').getArray();
  const inside = Array.from({ length: P.length / 3 }, (_, v) => part(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]));
  const old = prim.getIndices().getArray();
  const kept = [];
  for (let i = 0; i < old.length; i += 3)
    if ((inside[old[i]] && inside[old[i + 1]] && inside[old[i + 2]]) === all) kept.push(old[i], old[i + 1], old[i + 2]);
  const buffer = doc.getRoot().listBuffers()[0];
  prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(Uint32Array.from(kept)).setBuffer(buffer));
}
for (const [id, { from, size, turn, triangles, far, only: part, less, zero, ahead = 0, aside = 0 }] of Object.entries(
  STILLS,
)) {
  if (only.length && !only.includes(id)) continue;
  const doc = await io.read(path.join(delivery, 'models', from, 'source.glb'));
  await doc.transform(dequantize());
  const prim = doc.getRoot().listMeshes()[0].listPrimitives()[0];
  if (part ?? less) keep(doc, prim, part ?? less, !less);
  const has = prim.getIndices().getCount() / 3;
  console.log(id, 'has', has);
  reduce(doc, prim, Math.min(triangles, has), attrs);
  const [P, N] = ['POSITION', 'NORMAL'].map((n) => prim.getAttribute(n));
  const spin = new Matrix4().makeRotationY((-turn * Math.PI) / 180);
  const v = new Vector3();
  const [p, n] = [Float32Array.from(P.getArray()), Float32Array.from(N.getArray())];
  let floor = zero ?? 9;
  if (zero === undefined) for (let i = 1; i < p.length; i += 3) floor = Math.min(floor, p[i]);
  for (let i = 0; i < p.length; i += 3) {
    v.set(p[i] - ahead, p[i + 1] - floor, p[i + 2] - aside)
      .multiplyScalar(size)
      .applyMatrix4(spin)
      .toArray(p, i);
    v.fromArray(n, i).applyMatrix4(spin).toArray(n, i);
  }
  P.setArray(p);
  N.setArray(n);
  await doc.transform(prune());
  fs.writeFileSync(path.join(rigged, `${id}.glb`), await io.writeBinary(doc));
  await doc.transform(reorder({ encoder: MeshoptEncoder, target: 'performance' }));
  layout(doc, prim);
  fs.writeFileSync(path.join(GAME, `${id}.lod`), coarse(prim, far));
  const glb = await toKtx2(Buffer.from(await io.writeBinary(doc)));
  fs.writeFileSync(path.join(GAME, `${id}.glb`), glb);
  console.log(id, prim.getIndices().getCount() / 3, 'triangles', (glb.length / 1e6).toFixed(1), 'MB');
}
