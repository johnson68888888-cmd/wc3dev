// Cross the same sprays at each measured branch tip so a clump stays full from overhead and edge on.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { leaves } from './trees-leaves.mjs';
import { wood } from './trees-wood.mjs';

const up = new T.Vector3(0, 1, 0);
const heart = new T.Vector3(0, 2.2, 0);
const side = 256;
const margin = 5;
const layers = [7, 5, 3];
const tilt = [0, Math.PI / 2, 0, Math.PI / 4, -Math.PI / 4, 1, -1];
const azimuth = [0, 0, Math.PI / 2, 0.75, 2.35, 0, 1.57];

// Two thirds of a leaf tile are empty and cost as much to draw as its leaves. Eight sides close round the leaves.
function outline(atlas, tile) {
  const start = 2 * side + Math.floor(tile / 4) * side;
  const reach = new Array(8).fill(0);
  const ways = reach.map((_, k) => [Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)]);
  for (let i = 0; i < side * side; i++) {
    const x = i % side;
    const y = Math.floor(i / side);
    if (!atlas[((start + y) * 4 * side + (tile % 4) * side + x) * 4 + 3]) continue;
    for (const [k, [c, s]] of ways.entries()) {
      reach[k] = Math.max(reach[k], (x + 0.5 - side / 2) * c - (y + 0.5 - side / 2) * s + margin);
    }
  }
  return ways.map(([c, s], k) => {
    const [d, t] = ways[(k + 1) % 8];
    const [a, b] = [reach[k], reach[(k + 1) % 8]].map((r) => Math.min(r / (0.49 * side), 1) * Math.SQRT2);
    return [a * t - b * s, b * c - a * d];
  });
}

function spray(rows, at, size, turn, layer, tile, corners) {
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
  for (let j = 2; j < corners.length; j++) rows.ix.push(first, first + j - 1, first + j);
}

function foliage(clumps, lod, outlines) {
  const rows = { pos: [], nor: [], tex: [], ix: [] };
  for (const [i, [x, y, z, radius, height]] of clumps.entries()) {
    const at = new T.Vector3(x, y, z);
    const size = new T.Vector3(radius, height, radius);
    for (let j = 0; j < layers[lod]; j++) {
      const tile = (i * 3 + j) % 8;
      spray(rows, at, size, i * 2.4, j, tile, outlines[tile]);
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

/** Number each leaf card in whole steps of its u: the side of the crown it is on, 16 ways round and 8 high, and
 *  then its place in the clump. pine.gdshader leaves out the cards that the rest of the crown hides. */
export function sided(part, lod) {
  const geometry = part.geometry.clone();
  const { normal, uv } = geometry.attributes;
  const way = new T.Vector3();
  const n = new T.Vector3();
  let card = 0;
  for (let i = 0; i < uv.count; i++) {
    if (uv.getY(i) < 0.5) continue;
    way.set(0, 0, 0);
    for (let j = 0; j < 8; j++) way.add(n.fromBufferAttribute(normal, i + j));
    way.normalize();
    const round = Math.floor((Math.atan2(way.z, way.x) / (2 * Math.PI) + 1) * 16) % 16;
    const high = Math.min(7, Math.floor((way.y + 1) * 4));
    const code = ((card++ % layers[lod]) * 8 + high) * 16 + round;
    for (let j = 0; j < 8; j++) uv.setX(i + j, uv.getX(i + j) + code);
    i += 7;
  }
  return new T.Mesh(geometry);
}

export function build(part, folder, kind, guide) {
  const atlas = Buffer.alloc(4 * 1024 ** 2);
  const { trunks, colour } = wood(part, folder, guide, atlas, kind);
  leaves(folder, guide, atlas, colour);
  const outlines = Array.from({ length: 8 }, (_, tile) => outline(atlas, tile));
  const levels = trunks.map((trunk, i) => {
    const geometry = mergeGeometries([trunk, foliage(guide.clumps, i, outlines)]);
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
