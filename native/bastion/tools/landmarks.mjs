// Convert the same calligraphy outlines, split mechanical parts and PBR textures as the original map.
import { readFileSync as read, readdirSync } from 'node:fs';
import { dirname } from 'node:path';
import * as T from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { emit, geom, getModel, texture } from '../../../experiments/godot-siege/baker.mjs';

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
async function building(p) {
  const { parts } = await getModel(p.url);
  if (p.key === 'mine') wagon(parts[0]);
  let low = Number.POSITIVE_INFINITY;
  let high = Number.NEGATIVE_INFINITY;
  const pieces = [];
  for (const [j, part] of parts.entries()) {
    const name = j ? `${p.key}-${j}` : p.key;
    emit(name, part, null, 0);
    low = Math.min(low, geom[name].min[1]);
    high = Math.max(high, geom[name].max[1]);
    pieces.push({ name, bone: part.parent.name });
  }
  const res = p.url.startsWith('buildings/') ? 768 : 1024;
  texture(p.file, p.key, res);
  const dir = dirname(p.file);
  for (const [id, match] of [
    ['-n', /^normal/i],
    ['-orm', /^(orm|metallicroughness)/i],
  ]) {
    const file = readdirSync(`art/${dir}`).find((x) => match.test(x));
    if (!file) throw Error(`Missing finish ${dir}${id}`);
    texture(`${dir}/${file}`, p.key + id, res);
  }
  return { pieces, low, high };
}
// The camera can pitch steeply enough to project a parapet above the centre of a high roof.
function silhouette(d, dst) {
  const main = d.parts[0];
  const peaks = new Map();
  const angle = (main.yaw ?? 0) + ((d.turn ?? 0) * Math.PI) / 2;
  const co = Math.cos(angle);
  const si = Math.sin(angle);
  const scale = main.scale ?? 1;
  for (const piece of main.pieces ?? []) {
    const b = read(`${dst + piece.name}.meshbin`);
    const xyz = new Float32Array(b.buffer, b.byteOffset, geom[piece.name].n * 3);
    for (let j = 0; j < xyz.length; j += 3) {
      const z = Math.round((xyz[j + 2] * co - xyz[j] * si) * scale * 100) * 0.01;
      const y = xyz[j + 1] * scale + (main.y ?? 0);
      if (y > (peaks.get(z) ?? Number.NEGATIVE_INFINITY)) peaks.set(z, y);
    }
  }
  return envelope(peaks);
}
function envelope(peaks) {
  const top = [];
  for (const [x, y] of [...peaks].sort((a, b) => a[0] - b[0])) {
    while (top.length >= 2) {
      const [a, b] = top.at(-2);
      const [c, e] = top.at(-1);
      if ((c - a) * (y - b) < (e - b) * (x - a)) break;
      top.pop();
    }
    top.push([x, y]);
  }
  return top.map(([x, y]) => [+x.toFixed(2), +y.toFixed(3)]);
}
async function assemble(s, buildings) {
  for (const p of s.parts) {
    if (!p.url) continue;
    if (p.key === 'gate') p.key = 'ancient-gate';
    if (!buildings.has(p.key)) buildings.set(p.key, await building(p));
    const { pieces, low, high } = buildings.get(p.key);
    p.pieces = pieces;
    if (p.floor) p.y = -low * p.scale - 0.06;
    s.top = Math.max(s.top ?? 0, p.top ?? 0, high * (p.scale ?? 1) + (p.y ?? 0));
    delete p.url;
    delete p.file;
  }
}
export async function outposts(rules, dst) {
  const words = new Map();
  const buildings = new Map();
  rules.frontier = JSON.parse(read(`${dst}frontier.json`));
  for (const map of rules.maps) {
    const layer = JSON.parse(read(`${dst + map.id}.json`));
    for (const s of layer.sites) {
      if (!words.has(s.name)) {
        const label = `inscription-${words.size}`;
        lettering(label, s.name, rules.frontier.label);
        words.set(s.name, label);
      }
      s.label = words.get(s.name);
      if (s.loot) {
        s.drop = rules.stores.source.findIndex((row) => row.key === s.loot);
        if (s.drop < 0) throw Error(`Unknown reward ${s.loot}`);
      }
      await assemble(s, buildings);
      s.profile = silhouette(s, dst);
    }
    map.layer = layer;
  }
}
