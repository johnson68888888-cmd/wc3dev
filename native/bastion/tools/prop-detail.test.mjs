// Verify the native prop sources without requiring a staged Windows client.
import assert from 'node:assert/strict';
import { readFileSync as read } from 'node:fs';
import { test } from 'node:test';
import * as T from 'three';
import { parse } from '../../../experiments/godot-siege/baker.mjs';
import { visibility } from './prop-shade.mjs';
import { model } from './siege-forms.mjs';

const records = JSON.parse(read('art/manifest.json')).assets;

test('the shrub keeps complete UV islands and both branches through every distance', async () => {
  const { geometry: g } = await model('shrub');
  const spec = records.find((r) => r.name === 'siege-shrub').native;
  const { position, uv } = g.attributes;
  const { min, max } = g.boundingBox;
  assert.ok(max.x - min.x > 0.88 && max.y - min.y > 0.54);
  assert.equal(spec.triangles[0], g.index.count / 3);
  const file = read('art/siege/shrub/canopy.lod');
  let offset = (spec.triangles.length - 1) * 4;
  const vertices = new Set(g.index.array);
  for (const [i, size] of spec.triangles.slice(1).entries()) {
    assert.equal(file.readUInt32LE(i * 4), size * 3);
    assert.ok(size < spec.triangles[i]);
    const list = new Uint16Array(file.buffer, file.byteOffset + offset, size * 3);
    offset += list.byteLength;
    const tops = [0, 0];
    for (let k = 0; k < list.length; k++) {
      const j = list[k];
      assert.ok(vertices.has(j));
      const leaf = uv.getX(j) > 0.5;
      assert.equal(leaf, uv.getX(list[k - (k % 3)]) > 0.5);
      const side = position.getX(j) < 0 ? 0 : 1;
      if (leaf) tops[side] = Math.max(tops[side], position.getY(j));
    }
    assert.ok(tops[0] > 0.49 && tops[1] > 0.34);
  }
  assert.equal(offset, file.length);
});

test('the bake shades cavities more than the outside of a closed object', () => {
  const box = new T.BoxGeometry(1, 1, 1, 4, 4, 4);
  const light = visibility(box, box.index.array);
  const normals = box.attributes.normal.array;
  for (let i = 0; i < normals.length; i++) normals[i] *= -1;
  const dark = visibility(box, box.index.array);
  const mean = (a) => a.reduce((n, x) => x + n, 0) / a.length;
  assert.ok(mean(light) > 0.94);
  assert.ok(mean(dark) < mean(light) - 0.4);
});

test('all foreground Tripo meshes retain their paint, relief and metal maps', async () => {
  const selected = records.filter((row) => row.native?.tool.endsWith('/prop-detail.mjs'));
  assert.equal(selected.length, 26);
  for (const { dir, native, raw } of selected) {
    const bytes = read(`${dir}/${native.source}`);
    assert.equal(bytes.length, native.sourceBytes);
    const { parts } = await parse(bytes);
    assert.equal(parts.length, 1);
    const g = parts[0].geometry;
    assert.equal(g.index.count, native.triangles[0] * 3);
    assert.ok(native.triangles[0] > native.triangles[1] && native.triangles[0] < raw.triangles);
    assert.equal(g.attributes.position.count, g.attributes.uv.count);
    assert.equal(native.maps.length, 3);
    for (const path of native.maps) assert.ok(bytes.includes(read(`${dir}/${path}`)), path);
  }
});
