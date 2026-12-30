// Geometry invariants shared by the city, the army and the model lab.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as T from 'three';
import { getModel } from '../../../experiments/godot-siege/baker.mjs';
import { unfold } from './joints.mjs';
import { mend } from './mend.mjs';
import { distant, replaceSurface } from './surfaces.mjs';

function area(uv, ix, j) {
  const [a, b, c] = [0, 1, 2].map((k) => new T.Vector2().fromBufferAttribute(uv, ix[j + k]));
  return Math.abs(b.sub(a).cross(c.sub(a)));
}

test('the rotating generator retains every pivot and assigns a real chart to each cut', async () => {
  const model = await getModel('sky/P02');
  const part = model.parts.find((p) => p.name === 'core-mesh');
  const { position, uv } = part.geometry.attributes;
  const points = (i) => new T.Vector3().fromBufferAttribute(position, i);
  const ix = part.geometry.index.array;
  const coarse = ix.filter((_, j) => j % 6 < 3);
  const { full, low } = unfold(part, coarse);
  const now = part.geometry.attributes;
  for (const [source, indices] of [
    [ix, full],
    [coarse, low],
  ]) {
    assert.equal(source.length, indices.length);
    let covered = 0;
    for (let j = 0; j < indices.length; j++) {
      const k = indices[j];
      const at = new T.Vector3().fromBufferAttribute(now.position, k);
      assert.ok(at.distanceTo(points(source[j])) < 1e-6);
      if (k < position.count) continue;
      assert.ok(now.uv.getX(k) > 8 / 9);
      if (j % 3 !== 0) continue;
      assert.equal(area(uv, source, j), 0);
      assert.ok(area(now.uv, indices, j) > 0);
      const n = new T.Vector3().fromBufferAttribute(now.normal, k);
      const t = new T.Vector3().fromBufferAttribute(now.tangent, k);
      assert.ok(Math.abs(n.length() - 1) < 0.0001 && Math.abs(n.dot(t)) < 0.0001);
      covered++;
    }
    assert.ok(covered > 40);
  }
});

for (const url of ['tide/B4', 'buildings/cache', 'legion/D01']) {
  test(`${url} keeps world bounds and regenerates distant indices on every part`, async () => {
    const model = await getModel(url);
    if (url === 'tide/B4') assert.equal(model.parts[0].name, 'lock');
    assert.ok(model.parts.length > 0);
    for (const [i, part] of model.parts.entries()) {
      const bounds = () => new T.Box3().setFromObject(part, true);
      const old = bounds();
      const first = part.geometry.index.count;
      assert.equal(await replaceSurface(url, part, i), true);
      const current = bounds();
      assert.ok(current.min.distanceTo(old.min) < 0.002 && current.max.distanceTo(old.max) < 0.002);
      const g = part.geometry;
      assert.ok(g.index.count > first);
      const count = g.attributes.position.count;
      for (const key of ['normal', 'uv', 'tangent']) assert.equal(g.attributes[key].count, count);
      const low = distant(g, Math.floor(first / 9));
      assert.ok(low.length > 0 && low.length < first && low.length % 3 === 0);
      for (const k of low) assert.ok(k < count);
    }
  });
}

test('the ribbed barricade has textured faces on both sides of the wall', async () => {
  const [part] = (await getModel('legion/D01')).parts;
  await replaceSurface('legion/D01', part);
  const g = part.geometry.clone().applyMatrix4(part.matrixWorld);
  const { position, uv } = g.attributes;
  const ix = g.index.array;
  for (const outward of [-1, 1]) {
    let faces = 0;
    let mapped = 0;
    for (let i = 0; i < ix.length; i += 3) {
      if (position.getZ(ix[i]) * outward < 0.12) continue;
      faces++;
      if (area(uv, ix, i) > 1e-10) mapped++;
    }
    assert.ok(faces > 1000 && mapped > faces * 0.95);
  }
});

test('the two sides of a collapsed skin seam retain their weights and sample a neighbouring chart', () => {
  const g = new T.BufferGeometry();
  const points = [
    [0, 0, 0],
    [1, 0, 0],
    [0, 1, 0],
    [1, 0, 0],
    [0, 1, 0],
    [1, 1, 0],
  ];
  g.setAttribute('position', new T.Float32BufferAttribute(points.flat(), 3));
  g.setAttribute('uv', new T.Float32BufferAttribute([0.2, 0.2, 0.3, 0.2, 0.2, 0.3, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5], 2));
  g.setAttribute(
    'skinIndex',
    new T.Uint16BufferAttribute(
      points.flatMap((_, i) => [300 + i, i, 0, 0]),
      4,
    ),
  );
  g.setAttribute(
    'skinWeight',
    new T.Float32BufferAttribute(
      points.flatMap(() => [0.7, 0.3, 0, 0]),
      4,
    ),
  );
  g.setIndex([0, 1, 2, 3, 4, 5]);
  const part = new T.Mesh(g);
  assert.equal(mend(part), 1);
  const { index, attributes: fixed } = part.geometry;
  assert.ok(Math.abs(area(fixed.uv, index.array, 3) - area(g.attributes.uv, g.index.array, 0)) < 1e-7);
  assert.ok(fixed.skinIndex.array instanceof Uint16Array);
  for (let i = 0; i < 6; i++) {
    const j = index.getX(i);
    for (const k of ['position', 'skinIndex', 'skinWeight']) {
      const width = fixed[k].itemSize;
      for (let c = 0; c < width; c++) assert.equal(fixed[k].getComponent(j, c), g.attributes[k].getComponent(i, c));
    }
  }
  assert.equal(mend(part), 0);
});
