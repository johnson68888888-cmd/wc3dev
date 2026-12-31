// The queens as they were cut anew: no gap between gown and head, sound joints, and a square of paint for the face.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dressedModel } from './bind.mjs';
import { masters } from './pigment.mjs';

for (const id of ['V12', 'V13'])
  test(`the head of ${id} sits on her gown`, async () => {
    const { parts } = await dressedModel(`calamity/${id}`);
    const { position: p, uv, skinWeight: w, skinIndex: j } = parts[0].geometry.attributes;
    const ix = parts[0].geometry.index.array;
    const at = (i) => `${p.getX(i)},${p.getY(i)},${p.getZ(i)}`;
    const spots = [new Map(), new Map()];
    for (let i = 0; i < p.count; i++) {
      const sum = w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i);
      assert.ok(Math.abs(sum - 1) < 0.01, `weights of point ${i}`);
      spots[uv.getX(i) > 0.5 ? 1 : 0].set(at(i), i);
    }
    // Every open edge of the head ends on a point of the gown, held by the same joints.
    const shared = [...spots[1]].filter(([key]) => spots[0].has(key));
    assert.ok(shared.length > 300, `${shared.length} points in common`);
    for (const [key, i] of shared) {
      const k = spots[0].get(key);
      for (let q = 0; q < 4; q++) {
        assert.ok(Math.abs(w.getComponent(i, q) - w.getComponent(k, q)) < 0.02, `pull at ${key}`);
        if (w.getComponent(i, q) > 0.02) assert.equal(j.getComponent(i, q), j.getComponent(k, q));
      }
    }
    const sides = [0, 0];
    for (let i = 0; i < ix.length; i += 3) {
      const right = [0, 1, 2].map((k) => uv.getX(ix[i + k]) > 0.5);
      assert.ok(
        right.every((v) => v === right[0]),
        'a face takes paint from both squares',
      );
      sides[Number(right[0])]++;
    }
    assert.ok(sides[1] > 20000 && sides[0] > 28000, sides.join('/'));
    for (const tail of ['', '-n', '-orm']) assert.match(masters.get(id + tail)[2], /visage/);
  });
