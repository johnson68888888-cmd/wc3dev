// Cross the same sprays at each measured branch tip so a clump stays full from overhead and edge on.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { leaves } from './trees-leaves.mjs';
import { wood } from './trees-wood.mjs';

const up = new T.Vector3(0, 1, 0);
const heart = new T.Vector3(0, 2.2, 0);
const corners = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
];
const layers = [7, 5, 3];
const tilt = [0, Math.PI / 2, 0, Math.PI / 4, -Math.PI / 4, 1, -1];
const azimuth = [0, 0, Math.PI / 2, 0.75, 2.35, 0, 1.57];

function spray(rows, at, size, turn, layer, tile) {
  const angle = azimuth[layer] + turn;
  const across = new T.Vector3(Math.cos(angle), 0, Math.sin(angle));
  const cant = at.y > 4.5 ? 0.18 : 0;
  const rise = up.clone().applyAxisAngle(across, tilt[layer] + cant);
  const first = rows.pos.length / 3;
  for (const [x, y] of corners) {
    const offset = across.clone().multiplyScalar(x).addScaledVector(rise, y).multiply(size);
    rows.pos.push(...at.clone().add(offset).toArray());
    rows.nor.push(0, 1, 0);
    rows.tex.push(((tile % 4) + 0.5 + 0.49 * x) / 4, (2.5 + Math.floor(tile / 4) - 0.49 * y) / 4);
  }
  for (const j of [0, 1, 2, 2, 3, 0]) rows.ix.push(j + first);
}

function foliage(clumps, lod) {
  const rows = { pos: [], nor: [], tex: [], ix: [] };
  for (const [i, [x, y, z, radius, height]] of clumps.entries()) {
    const at = new T.Vector3(x, y, z);
    const size = new T.Vector3(radius, height, radius);
    for (let j = 0; j < layers[lod]; j++) {
      spray(rows, at, size, i * 2.4, j, (i * 3 + j) % 8);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(rows.pos, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(rows.nor, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(rows.tex, 2));
  return g.setIndex(rows.ix);
}

// Leaf cards take the light of the round crown they stand for, whichever way they face.
function round({ attributes: { position, normal } }, first) {
  const n = new T.Vector3();
  for (let i = first; i < position.count; i++) {
    n.fromBufferAttribute(position, i).sub(heart).normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
  }
}

export function build(part, folder, kind, guide) {
  const atlas = Buffer.alloc(4 * 1024 ** 2);
  const { trunks, colour } = wood(part, folder, guide, atlas, kind);
  leaves(folder, guide, atlas, colour);
  const levels = trunks.map((trunk, i) => {
    const geometry = mergeGeometries([trunk, foliage(guide.clumps, i)]);
    const [x, , z] = guide.stem[0];
    geometry.translate(-x, 0, -z);
    const p = geometry.attributes.position;
    const box = new T.Box3().setFromBufferAttribute(p);
    let radius = 0;
    for (let j = 0; j < p.count; j++) radius = Math.max(radius, Math.hypot(p.getX(j), p.getZ(j)));
    const scale = Math.min(1, kind.diameter / (2 * radius));
    geometry.scale(scale, kind.height / box.max.y, scale);
    round(geometry, trunk.attributes.position.count);
    return new T.Mesh(geometry);
  });
  return { levels, atlas };
}
