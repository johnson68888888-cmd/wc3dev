// Move the Tripo props onto their in-game pivots. All dimensions below are local to the original animation.
import { readFileSync as read, writeFileSync as write } from 'node:fs';
import * as T from 'three';
import { MeshoptSimplifier as simplify } from 'three/addons/libs/meshopt_simplifier.module.js';
import { deinterleaveGeometry } from 'three/addons/utils/BufferGeometryUtils.js';
import { emit, geom, parse } from '../../../experiments/godot-siege/baker.mjs';
import { load, save } from './trees-pixels.mjs';

const mapNames = { '': 'baseColor.jpg', '-n': 'normal.png', '-orm': 'metallicRoughness.jpg' };
const folder = (id) => `art/siege/${id}/`;

export function paint(id, dst, key, size) {
  for (const [tail, file] of Object.entries(mapNames)) {
    const pixels = load(folder(id) + file, size);
    save(`${dst}${key}${tail}.png`, pixels, size);
  }
}

export async function model(id) {
  const { parts } = await parse(read(`${folder(id)}source.glb`));
  const part = parts[0];
  const g = part.geometry;
  deinterleaveGeometry(g);
  g.applyMatrix4(part.matrixWorld);
  if (['banner', 'shrub', 'arms', 'knell'].includes(id)) g.rotateY(-Math.PI / 2);
  g.computeBoundingBox();
  g.translate(0, -g.boundingBox.min.y, 0);
  if (id === 'rib') {
    // The thick joint is on the left. Carry it to the ground and turn the arc into the corridor (+z).
    g.translate(0.49, -0.571, 0.11);
    const v = new T.Vector3(0, -0.5, -Math.sqrt(0.75));
    const up = new T.Vector3(1, 0, 0);
    g.applyMatrix4(new T.Matrix4().makeBasis(v, up, v.clone().cross(up)).transpose());
    g.scale(1.65, 1.02, 1.02);
  } else if (id === 'club') {
    // Align the photographed handle, not the iron spikes, to the old War_club node's y axis.
    g.translate(-0.007, -0.489, -0.035);
    g.rotateX(0.131);
    g.rotateZ(-0.012);
    g.scale(2.65, 2.045, 2.65);
    g.translate(-0.003, 0, 0.013);
  }
  return new T.Mesh(g);
}

export function reduce(g, budget, list = g.index.array, weight = 1.5) {
  const { position, uv } = g.attributes;
  const [ix] = simplify.simplifyWithAttributes(
    Uint32Array.from(list),
    position.array,
    3,
    uv.array,
    2,
    [weight, weight],
    null,
    budget * 3,
    0.15,
    ['Prune', 'Permissive'],
  );
  if (ix.length === 0) throw Error('Empty siege LOD');
  return ix;
}

// Reuse the remapped vertices of the near mesh at both lower detail levels.
export function levels(key, part, dst, [near, middle, far]) {
  const g = part.geometry;
  const full = reduce(g, near);
  emit(key, part, full, 0);
  if (!middle) return;
  const ids = new Map();
  for (const i of full) if (!ids.has(i)) ids.set(i, ids.size);
  const folded = reduce(g, middle, full, 0.28);
  const coarse = reduce(g, far, folded, 0.06);
  const out = [];
  for (const list of [folded, coarse]) {
    const ix = list.map((i) => ids.get(i));
    for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]];
    out.push(Buffer.from(ix.buffer));
  }
  geom[key].levels = [folded.length, coarse.length];
  write(`${dst + key}.levels`, Buffer.concat(out));
}
