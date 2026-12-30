// Convert the same calligraphy outlines, split mechanical parts and PBR textures as the original map.
import { readFileSync as read, readdirSync } from 'node:fs';
import { dirname } from 'node:path';
import * as T from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { emit, geom, getModel } from '../../../experiments/godot-siege/baker.mjs';
import { packedImage, REWRAPPED } from './atlas-image.mjs';
import { unfold } from './joints.mjs';
import { panel } from './steel.mjs';
import { replaceSurface } from './surfaces.mjs';
import { load, save } from './trees-pixels.mjs';
import { HERD } from './yak.mjs';

const shapes = JSON.parse(read('games/bastion3d/src/assets/fonts/landmarks.txt'));
function glyph(char, l) {
  const path = new T.ShapePath();
  for (const [start, ...edges] of shapes[char]) {
    path.moveTo(...start);
    for (const p of edges) {
      if (p.length === 2) path.lineTo(...p);
      else path.quadraticCurveTo(...p);
    }
    path.currentPath.closePath();
  }
  return new T.ExtrudeGeometry(path.toShapes(), {
    depth: l.depth,
    bevelEnabled: false,
    curveSegments: l.segments,
  }).center();
}
function lettering(key, name, l) {
  let x = 0;
  const chars = [];
  for (const char of name) {
    if (char === ' ') {
      x += l.space;
      continue;
    }
    const g = glyph(char, l);
    const width = g.boundingBox.max.x - g.boundingBox.min.x;
    chars.push(g.translate(x + width / 2, 0, 0));
    x += width + l.gap;
  }
  const g = mergeGeometries(chars).center();
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    if (p.getZ(i) < 0) p.setXY(i, p.getX(i) + l.shadow / 2, p.getY(i) - l.shadow);
    g.attributes.uv.setXY(i, 0, 0);
  }
  emit(key, new T.Mesh(mergeVertices(g)), null, 0);
}
function wagon(part) {
  const g = part.geometry;
  const mid = new T.Vector3();
  const p = g.attributes.position;
  const fixed = [];
  const moving = [];
  for (let i = 0; i < g.index.count; i += 3) {
    const ids = [g.index.getX(i), g.index.getX(i + 1), g.index.getX(i + 2)];
    const coords = [0, 1, 2].map((k) => ids.reduce((a, j) => a + p.getComponent(j, k), 0) / 3);
    const { x, y, z } = mid.fromArray(coords).applyMatrix4(part.matrixWorld);
    const t = Math.abs(x + 0.04 - 0.18 * (z - 1.38));
    const inside = t < 0.321 && y > 0.027 && y < 0.72 && z > 0.86 && z < 1.72;
    (inside ? moving : fixed).push(...ids);
  }
  if (!moving.length) throw new Error('Missing cart');
  g.setIndex(moving);
  emit('oreCart', part, null, 0);
  g.setIndex(fixed);
}
function finish(p, dst, joint) {
  const res = p.file.startsWith('props/') ? 1024 : p.url.startsWith('buildings/') ? 1536 : 2048;
  geom[p.key].detail = true;
  if (REWRAPPED.has(p.key)) {
    for (const kind of ['', '-n', '-orm'])
      packedImage(`games/bastion3d/src/assets/${p.url}.glb`, kind, `${dst + p.key + kind}.png`, res);
    return;
  }
  function paint(file, tail, side) {
    const to = dst + p.key + tail + '.png';
    if (joint) panel('art/' + file, tail, to, side);
    else save(to, load('art/' + file, side), side);
  }
  paint(p.file, '', res);
  const dir = dirname(p.file);
  for (const [id, match] of [
    ['-n', /^normal/i],
    ['-orm', /^(orm|metallicroughness)/i],
  ]) {
    const file = readdirSync(`art/${dir}`).find((x) => match.test(x));
    if (!file) throw Error(`Missing finish ${dir}${id}`);
    const side = id === '-n' && res === 2048 ? 1536 : 1024;
    paint(`${dir}/${file}`, id, side);
  }
}
export async function building(p, dst) {
  const { parts } = await getModel(p.url);
  if (p.key === 'mine') wagon(parts[0]);
  const joint = p.url.startsWith('sky/') || p.key === 'court-vault';
  for (const [j, part] of parts.entries()) {
    const name = j ? `${p.key}-${j}` : p.key;
    await replaceSurface(p.url, part, j);
    if (joint) unfold(part);
    emit(name, part, null, 0);
  }
  finish(p, dst, joint);
}
export async function outposts(maps, style, parts, dst) {
  const done = new Set();
  for (const map of maps) {
    for (const site of map.layer.sites) {
      if (done.has(site.label)) continue;
      lettering(site.label, site.name, style);
      done.add(site.label);
    }
  }
  // The yak beside the depot breathes: tools/yak.mjs.
  for (const part of parts) if (part.key !== HERD) await building(part, dst);
}
