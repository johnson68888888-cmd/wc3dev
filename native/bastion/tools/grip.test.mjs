// Check both sides of the fitted wrist with the same simplified UVs used by the actor baker.
import assert from 'node:assert/strict';
import { readFileSync as read } from 'node:fs';
import { test } from 'node:test';
import * as T from 'three';
import { fine, sample } from '../../../experiments/godot-siege/baker.mjs';
import { dressedModel } from './bind.mjs';
import { fingers } from './fingers.mjs';
import { paints, patch, stain } from './gloves.mjs';
import { mend } from './mend.mjs';
import { thread } from './needle.mjs';
import { masters } from './pigment.mjs';
import { soldier } from './wardrobe.mjs';

const units = read('native/bastion/data/core/units.jsonl', 'utf8').trim().split('\n').map(JSON.parse);
const { media } = JSON.parse(read('native/bastion/data/bake/actors.json'));
const v = () => new T.Vector3();

function islands(key, g, original) {
  const uv = g.attributes.uv;
  const index = g.index.array;
  const charts = [0, 1, 2].map((i) => patch(key, i));
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i];
    const b = index[i + 1];
    const c = index[i + 2];
    const us = [a, b, c].map((id) => 2048 * uv.getX(id));
    const vs = [a, b, c].map((id) => 2048 * uv.getY(id));
    const contains = (p, r) =>
      Math.max(...us) >= p[0] - r &&
      Math.min(...us) <= p[0] + r &&
      Math.max(...vs) >= p[1] - r &&
      Math.min(...vs) <= p[1] + r;
    if (a < original) {
      if (charts.some((p) => contains(p, (p[2] ?? 40) / 2 + 6)))
        assert.fail(key + ' reserved paint covers the costume');
    } else {
      assert.ok(
        charts.some(
          ([x, y, span = 40]) =>
            us.every((u) => Math.abs(x - u) <= span / 2 + 0.01) && vs.every((v) => Math.abs(y - v) <= span / 2 + 0.01),
        ),
      );
    }
  }
}

function skin(key, mesh, base) {
  const { position, skinIndex, skinWeight, normal } = mesh.geometry.attributes;
  const digits = new Set();
  const fingers = [];
  for (let i = base; i < position.count; i++) {
    const weight = v().fromBufferAttribute(skinWeight, i);
    assert.ok(Math.abs(weight.x + weight.y - 1) < 0.0001);
    assert.ok(v().fromBufferAttribute(normal, i).length() > 0.99, key + ' unlit fingertip');
    const name = mesh.skeleton.bones[skinIndex.getX(i)].name;
    if (name === 'HandR') fingers.push(i);
    else {
      if (weight.x > 0) digits.add(name);
      if (weight.y > 0) digits.add(mesh.skeleton.bones[skinIndex.getY(i)].name);
    }
  }
  if (digits.size) assert.equal(digits.size, 16, key);
  assert.ok(fingers.length > 500);
  return { fingers, articulated: digits.size > 0 };
}

function close(model, mesh, ids, mount) {
  const hand = model.scene.getObjectByName(mount.bone);
  const axis = v().fromArray(mount.along).normalize();
  const origin = v().fromArray(mount.at);
  const gather = () =>
    ids.map((i) => {
      const p = v().fromBufferAttribute(mesh.geometry.attributes.position, i);
      mesh.applyBoneTransform(i, p).applyMatrix4(mesh.matrixWorld);
      return hand.worldToLocal(p).sub(origin);
    });
  let start;
  sample(model, ['Idle', 'Attack', 'Death'], 6, () => {
    const points = gather();
    if (!start) start = points;
    let outside = 0;
    let inside = 0;
    let gap = Number.POSITIVE_INFINITY;
    for (const [j, p] of points.entries()) {
      assert.ok(p.distanceTo(start[j]) < 0.0002);
      outside = Math.max(outside, p.dot(axis));
      inside = Math.min(inside, p.dot(axis));
      gap = Math.min(gap, p.clone().cross(axis).length());
    }
    assert.ok(outside > 0 && inside < 0);
    assert.ok(gap > 0.012 && gap < 0.07, mount.id + ' grip gap ' + gap);
  });
}

test('ten grips close on their own staffs, spear or bow, and five free hands keep per-joint skinning', async () => {
  let animated = 0;
  const visitors = paints.filter((k) => k.startsWith('visitor-'));
  for (const key of visitors) {
    const { url } = media.find((entry) => entry.key === key);
    const m = await dressedModel(url);
    const mesh = m.parts[0];
    mend(mesh);
    const before = mesh.geometry.attributes.position.count;
    const mount = m.scene.getObjectByName('actor').userData.props[0];
    const weapon = (await dressedModel(url.split('/')[0] + '/' + mount.id)).parts[0];
    const { hp } = units.find((u) => u.art === key);
    const ix = fine(mesh, hp > 4000 ? 44000 : hp > 600 ? 26000 : 18000);
    const after = fingers(key, mesh, ix, { mount, weapon });
    assert.ok(after.length <= ix.length + 3 * 3400, key + ' hand budget');
    islands(key, mesh.geometry, before);
    const row = skin(key, mesh, before);
    if (row.articulated) animated++;
    close(m, mesh, row.fingers, mount);
  }
  assert.equal(visitors.length, 10);
  assert.equal(animated, 5);
});

test('skin, glove and nail patches share their existing colour, normal and finish maps', () => {
  for (const key of paints) {
    for (const suffix of ['', '-n', '-orm']) {
      const id = key + suffix;
      const [, size] = masters.get(id);
      const layer = stain(id, Buffer.alloc(4 * size * size), size);
      for (let j = 0; j < 3; j++) {
        const [x, y] = patch(key, j).map((q) => (q * size) / 2048);
        const p = 4 * (y * size + x);
        assert.equal(layer[p + 3], 255);
        if (suffix === '-n') assert.ok(layer[p + 2] > 210);
        if (suffix === '-orm') assert.ok(layer[p + 1] > 110);
        assert.equal(layer[p + 4 * Math.ceil((((patch(key, j)[2] ?? 40) / 2 + 8) * size) / 2048) + 3], 0);
      }
    }
  }
});

test('the four free forearms lifted from the thighs keep only their own skin weights', async () => {
  for (const url of ['calamity/N01', 'calamity/N02', 'calamity/R01', 'legion/S02']) {
    const {
      parts: [part],
    } = await dressedModel(url);
    const { skinIndex, skinWeight } = part.geometry.attributes;
    let seen = 0;
    for (let i = 0; i < skinIndex.count; i++) {
      const names = [0, 1, 2, 3].map((j) => part.skeleton.bones[skinIndex.getComponent(i, j)].name);
      const weights = [0, 1, 2, 3].map((j) => skinWeight.getComponent(i, j));
      const primary = names[weights.indexOf(Math.max(...weights))];
      if (!/fore|elbow|wrist|hand/i.test(primary)) continue;
      seen++;
      assert.ok(Math.abs(weights.reduce((a, b) => a + b) - 1) < 0.0001, url + ' weight sum ' + i);
      for (const [j, name] of names.entries()) {
        if (/thigh|waist|hip|pelvis|shin|calf/i.test(name)) assert.equal(weights[j], 0, url + ' ' + name + ' ' + i);
      }
    }
    assert.ok(seen > 100, url);
  }
});

test('the embalmer closes one hand on the eye and keeps the glove off the other five arms', async () => {
  const {
    parts: [mesh],
  } = await dressedModel('legion/U05');
  mend(mesh);
  const { geometry } = mesh;
  const start = geometry.attributes.uv.count;
  const open = thread(mesh);
  islands('horde-U05', geometry, start);
  const { position, skinIndex } = geometry.attributes;
  const grip = mesh.skeleton.bones.findIndex((b) => b.name === 'Grip');
  assert.ok(position.count > start + 500 && grip >= 0);
  for (let i = start; i < position.count; i++) assert.equal(skinIndex.getX(i), grip);
  const closed = position.array.slice(3 * start);
  open(1);
  assert.notDeepEqual(position.array.slice(3 * start), closed);
  open(0);
  assert.deepEqual(position.array.slice(3 * start), closed);
});

test('the priest uses separate atlas regions for the robe, the winding and the moving palm', async () => {
  const { m, part } = await soldier('priest');
  const { position, uv } = part.geometry.attributes;
  const grip = part.skeleton.bones.findIndex((b) => b.name === 'GripR');
  let palm = 0;
  for (let i = 0; i < position.count; i++) {
    if (i >= m.supportCount) {
      assert.ok(uv.getX(i) >= 2 / 3 - 1e-6 && uv.getY(i) <= 0.500001);
    } else if (uv.getX(i) > 2 / 3 + 1e-6) {
      assert.ok(uv.getY(i) > 0.5);
      assert.equal(part.geometry.attributes.skinIndex.getX(i), grip);
      palm++;
    }
  }
  assert.ok(palm > 500);
  const rest = position.array.slice();
  m.openStaff(1);
  assert.notDeepEqual(position.array, rest);
  m.openStaff(0);
  assert.deepEqual(position.array, rest);
});
