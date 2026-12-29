// Test the actual tree bake and its alpha silhouettes in memory on a clean checkout.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as T from 'three';
import { kinds, limits, tree } from './trees.mjs';
import { connected } from './trees-contact.mjs';
import { render } from './trees-view.mjs';

const cameras = [0, 0.76, 1.07].flatMap((pitch) =>
  Array.from({ length: 8 }, (_, i) => ({ size: 192, scale: 29, pitch, turn: (i * Math.PI) / 4 })),
);

function measure(part, kind, lod) {
  const { index, attributes } = part.geometry;
  const { position, normal, uv } = attributes;
  assert.ok(index.count / 3 <= limits[lod]);
  const box = new T.Box3().setFromBufferAttribute(position);
  assert.equal(box.min.y, 0);
  assert.ok(Math.abs(box.max.y - kind.height) < 0.12);
  const points = [];
  for (let i = 0; i < position.count; i++) {
    const v = new T.Vector3().fromBufferAttribute(position, i);
    assert.ok(Math.abs(new T.Vector3().fromBufferAttribute(normal, i).length() - 1) < 0.001);
    assert.ok(uv.getX(i) >= 0 && uv.getX(i) <= 1 && uv.getY(i) >= 0 && uv.getY(i) <= 1);
    points.push(v);
  }
  const base = points.filter((v) => !v.y);
  assert.ok(base.length >= 3);
  const foot = new T.Box3().setFromPoints(base);
  assert.ok(foot.containsPoint(new T.Vector3()));
  let width = 0;
  for (const v of points) {
    for (const w of points) width = Math.max(width, (v.x - w.x) ** 2 + (v.z - w.z) ** 2);
  }
  assert.ok(width <= kind.diameter ** 2 + 0.001);
  console.log(lod, index.count / 3, 'triangles, width', Math.sqrt(width), 'height', box.max.y);
}

function compare(a, b) {
  let either = 0;
  let both = 0;
  const sums = [0, 0, 0];
  for (let i = 0; i < a.length; i += 4) {
    if (a[i + 3] || b[i + 3]) either++;
    if (!a[i + 3] || !b[i + 3]) continue;
    both++;
    for (let k = 0; k < 3; k++) sums[k] += a[i + k] - b[i + k];
  }
  return { overlap: both / either, tint: Math.max(...sums.map(Math.abs)) / both };
}

function outlines(levels, atlas) {
  const scores = cameras.flatMap((view) => {
    const [a, b, c] = levels.map((part) => render(part, atlas, view));
    return [compare(a, b), compare(b, c), compare(a, c)];
  });
  const worst = Math.min(...scores.map((s) => s.overlap));
  const change = Math.max(...scores.map((s) => s.tint));
  console.log('Minimum silhouette IoU', worst, 'maximum mean channel change', change);
  assert.ok(worst >= 0.8);
  assert.ok(change < 10);
}

for (const kind of kinds) {
  const { levels, atlas } = await tree(kind);
  test(`${kind.name} budgets, size, contact and UV`, () => {
    assert.equal(atlas.length, 4 * 1024 ** 2);
    assert.equal(levels.length, limits.length);
    for (let i = 0; i < 8; i++) {
      const x = (i % 4) * 256;
      const y = 512 + Math.floor(i / 4) * 256;
      const alpha = (dx, dy) => atlas[((y + dy) * 1024 + x + dx) * 4 + 3];
      assert.equal(alpha(128, 128), 255);
      for (let j = 0; j < 256; j++) assert.equal(alpha(j, 0) + alpha(j, 255) + alpha(0, j) + alpha(255, j), 0);
    }
    for (const [i, part] of levels.entries()) measure(part, kind, i);
  });
  test(`${kind.name} closed wood and connected leaves`, () => {
    for (const part of levels) connected(part, atlas);
  });
  test(`${kind.name} LOD continuity`, () => outlines(levels, atlas));
}
