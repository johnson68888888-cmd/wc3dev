// These checks run against the authored inputs. No staged client or graphics device is required.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as T from 'three';
import { dressedModel } from './bind.mjs';
import { irons } from './detail-paint.mjs';
import { unroll } from './distant.mjs';
import { prepare } from './ram.mjs';
import { formation } from './ranks.mjs';
import { load } from './trees-pixels.mjs';
import { dressed, soldier } from './wardrobe.mjs';
import { charts } from './weave.mjs';

function seam() {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0, 1, 0], 3));
  g.setAttribute(
    'uv',
    new T.Float32BufferAttribute([0.12, 0.1, 0.2, 0.1, 0.2, 0.2, 0.72, 0.8, 0.79, 0.91, 0.72, 0.91], 2),
  );
  g.setIndex([0, 1, 2, 3, 4, 5]);
  return g;
}

test('an edge crossing a paint seam takes the other copy of each vertex without moving it', () => {
  const faces = [0, 1, 4, 0, 2, 5];
  assert.deepEqual([...charts(seam(), faces)], [0, 1, 2, 3, 4, 5]);
  assert.deepEqual(faces, [0, 1, 4, 0, 2, 5]);
});

test('the mid-distance index addresses original tracks even when source vertices are out of order', () => {
  const g = seam();
  g.setIndex([1, 2, 0, 5, 3, 4]);
  const row = { n: 6, width: 6, rows: 1, poses: 80 };
  const vat = new Uint16Array(6 * 80 * 4);
  const p = g.attributes.position;
  for (let i = 0; i < 80; i++) {
    for (const [j, id] of g.index.array.entries()) {
      const at = (i * 6 + j) * 4;
      vat[at] = T.DataUtils.toHalfFloat(p.getX(id));
      vat[at + 1] = T.DataUtils.toHalfFloat(p.getY(id));
    }
  }
  const rig = { part: { geometry: g }, shapes: [g] };
  const { source, uv, indices } = formation('test', rig, row, vat);
  assert.equal(indices.length, 6);
  for (const [j, id] of source.entries()) {
    const vertex = g.index.getX(id);
    assert.equal(uv[j * 2], g.attributes.uv.getX(vertex));
    assert.equal(uv[j * 2 + 1], g.attributes.uv.getY(vertex));
  }
  assert.throws(() => formation('test', rig, { ...row, n: 4 }, vat), /Inconsistent/);
});

function checkMesh(mesh, materials) {
  const { triangles, uv, n, index, ids } = mesh;
  const tex = new Float32Array(uv.buffer, uv.byteOffset, 2 * n);
  const ix = new Uint32Array(triangles.buffer, triangles.byteOffset, index);
  assert.equal(ix.length % 3, 0);
  assert.ok(ix.length > 0 && ix.every((i) => i < n));
  assert.ok(tex.every((v) => v >= 0 && v <= 1));
  const groups = new Set();
  for (let j = 0; j < ix.length; j += 3) {
    const a = 2 * ix[j];
    const b = 2 * ix[j + 1];
    const c = 2 * ix[j + 2];
    const area = (tex[b] - tex[a]) * (tex[c + 1] - tex[a + 1]) - (tex[c] - tex[a]) * (tex[b + 1] - tex[a + 1]);
    assert.ok(Math.abs(area) > 1e-12, 'collapsed triangle on ' + mesh.suffix);
    const group = materials[ids[a / 2]];
    groups.add(group);
    assert.equal(group, materials[ids[b / 2]]);
    assert.equal(group, materials[ids[c / 2]]);
  }
  assert.equal(groups.size, new Set(materials).size);
}

function verify(key, part, shapes) {
  const order = [...new Set(part.geometry.index.array)];
  const owned = shapes.flatMap((g, i) => Array(g.attributes.position.count).fill(i));
  const groups = order.map((v) => owned[v]);
  const { meshes, maps } = unroll(key, order.length);
  assert.throws(() => unroll(key, order.length - 1), /Stale/);
  assert.equal(maps.length, key === 'hammer' ? 4 : 3);
  for (const map of maps) {
    assert.equal(map.toString('ascii', 8, 12), 'WEBP');
    assert.equal(map.readUInt32LE(4) + 8, map.length);
  }
  assert.equal(meshes.length, 2);
  for (const mesh of meshes) checkMesh(mesh, groups);
}

test('distant gear and body triangles stay separate and keep nonzero paint area at both distances', async () => {
  for (const key of [...dressed, 'ram']) {
    const { part, shapes } = key === 'ram' ? await prepare() : await soldier(key);
    verify(key, part, shapes);
  }
});

test('the dwarf and his hammer retain independent pose columns and the hammer retains its light', async () => {
  const { parts } = await dressedModel('canyon/hammer-guard');
  for (const [i, key] of ['hammer-guard', 'hammer'].entries()) verify(key, parts[i], [parts[i].geometry]);
});

test('the siege giant keeps iron on the cage, chains and cuffs and off the tunic and bare arms', async () => {
  const {
    shapes: [body],
  } = await prepare();
  const { uv, position } = body.attributes;
  const size = 1024;
  const mask = load(irons, size);
  function coverage(region) {
    let total = 0;
    let vertices = 0;
    for (let i = 0; i < uv.count; i++) {
      if (!region(Math.abs(position.getX(i)), position.getY(i), position.getZ(i))) continue;
      // The body occupies the left half of the atlas. The authored mask uses the original body UVs.
      const x = Math.min(size - 1, Math.floor(uv.getX(i) * size * 2));
      const y = Math.min(size - 1, Math.floor(uv.getY(i) * size));
      total += mask[4 * (y * size + x)];
      vertices++;
    }
    assert.ok(vertices > 100);
    return total / (255 * vertices);
  }
  assert.ok(coverage((x, y) => x < 0.145 && y > 1.88) > 0.84);
  assert.ok(coverage((x, y, z) => x > 0.12 && x < 0.22 && y > 1.5 && z > 0.15) > 0.65);
  assert.ok(coverage((x, y) => x > 0.5 && y > 1.12 && y < 1.17) > 0.77);
  assert.ok(coverage((x, y) => x < 0.235 && y > 0.83 && y < 1.05) < 0.02);
  assert.ok(coverage((x, y) => x > 0.34 && y > 1.39 && y < 1.59) < 0.02);
});
