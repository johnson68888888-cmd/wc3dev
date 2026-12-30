// Verify late motion on the real rigs and how the final rotation propagates to separate tracks.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as T from 'three';
import { foldNormal, sample } from '../../../experiments/godot-siege/baker.mjs';
import { balance, incline } from './balance.mjs';
import { dressedModel } from './bind.mjs';
import { fall } from './fall.mjs';
import { world } from './legs.mjs';
import { normalAt } from './tailor.mjs';

test('long hair and skirts spread without keeping the hands and heels in the air', async () => {
  for (const id of ['F1', 'S03A']) {
    const m = await dressedModel('arcane/' + id);
    fall(m, id);
    const joint = (key) => world(m.scene.getObjectByName(key));
    const offsets = [];
    const weights = [];
    sample(m, ['Death'], 20, () => {
      const hips = joint('Hips');
      const head = joint('Head');
      offsets.push(head.distanceTo(hips));
      weights.push({
        back: Math.abs(head.y - hips.y),
        span: joint('HandL').distanceTo(joint('HandR')),
        tips: ['FootL', 'FootR', 'HandL', 'HandR'].map((key) => joint(key).y),
      });
    });
    const end = weights.at(-1);
    const size = offsets[0];
    assert.ok(Math.abs(size - offsets.at(-1)) < size * 0.02);
    assert.ok(weights[0].back > size * 0.9 && end.back < size * 0.05);
    assert.ok(end.span > weights[0].span * 1.3);
    assert.ok(end.tips.every((y) => y >= 0 && y < size * 0.22));
  }
});

const vector = (...values) => new T.Vector3(...values);
const normal = vector(0, 1, 0);
function poses(name, points) {
  const stride = 4 * points.length;
  const vat = new Uint16Array(stride * 80);
  const anchors = Array.from({ length: 80 }, (_, frame) => {
    for (const [j, p] of points.entries()) {
      const at = frame * stride + j * 4;
      vat.set(p.map(T.DataUtils.toHalfFloat), at);
      vat[at + 3] = foldNormal(normal);
    }
    return [points[0].slice()];
  });
  return { name, g: { n: points.length, anchors }, stride, vat };
}

test('the last roll preserves a held prop’s direction and socket and leaves other clips alone', () => {
  const start = [0.5, 0.5, -0.25];
  const end = [0.25, 0.625, -0.25];
  const body = poses('visitor-arc-U01', [start, [0.1, 0, 0], [0.2, 0.1, 0]]);
  const tool = poses('staff', [start, end]);
  const copy = tool.vat.slice();
  const read = (at) => vector(...Array.from(tool.vat.subarray(at, at + 3), T.DataUtils.fromHalfFloat));
  assert.equal(balance(body, [tool], 1.5), true);
  const delta = vector(...end).sub(vector(...start));
  for (let frame = 0; frame < 80; frame++) {
    const at = frame * tool.stride;
    if (frame < 52 || frame >= 60) {
      assert.deepEqual(tool.vat.slice(at, at + 8), copy.slice(at, at + 8));
      assert.deepEqual(body.g.anchors[frame][0], start);
      continue;
    }
    const spin = incline(body.name, T.MathUtils.smoothstep(frame, 51, 58));
    const hilt = read(at);
    assert.ok(hilt.distanceTo(vector(...body.g.anchors[frame][0])) < 0.001);
    assert.ok(
      read(at + 4)
        .sub(hilt)
        .distanceTo(delta.clone().applyQuaternion(spin)) < 0.001,
    );
    assert.ok(normalAt(tool.vat[at + 3], vector()).distanceTo(normal.clone().applyQuaternion(spin)) < 0.03);
  }
  assert.notDeepEqual(read(59 * tool.stride).toArray(), start);
});
