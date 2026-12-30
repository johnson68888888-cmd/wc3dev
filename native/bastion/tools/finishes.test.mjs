// Target the thresholds where a relief, a garment or a held object used to break apart.
import assert from 'node:assert/strict';
import { readFileSync as read } from 'node:fs';
import { test } from 'node:test';
import * as T from 'three';
import { getModel, sample } from '../../../experiments/godot-siege/baker.mjs';
import { mount } from './basic.mjs';
import { dressedModel } from './bind.mjs';
import { aim, bow, drawPath, flexBow } from './bow.mjs';
import { dressedMotion } from './carry.mjs';
import { clear } from './clearance.mjs';
import { facade } from './facade.mjs';
import { step } from './footwork.mjs';
import { poses } from './king.mjs';
import { world } from './legs.mjs';
import { separate, turned } from './limbs.mjs';
import { masters } from './pigment.mjs';
import { shoulders } from './shoulders.mjs';
import { train } from './trains.mjs';
import { soldier } from './wardrobe.mjs';

test('the barracks has two separate index runs with the same four-tile footprint', () => {
  const { n, near, far, top, bytes } = facade();
  assert.ok(n < 65536 && near >= 3 * 45000 && far <= 3 * 7500 && far > 0);
  const mesh = new Float32Array(bytes.buffer, bytes.byteOffset, n * 13);
  const triangles = new Uint32Array(bytes.buffer, bytes.byteOffset + n * 52, near + far);
  assert.ok(mesh.every(Number.isFinite));
  const seen = new Set();
  for (const list of [triangles.subarray(0, near), triangles.subarray(near)]) {
    assert.equal(list.length % 3, 0);
    const points = [...new Set(list)];
    for (const i of points) {
      assert.ok(i < n && !seen.has(i));
      seen.add(i);
    }
    const bounds = [0, 1, 2].map((c) => points.map((i) => mesh[3 * i + c]));
    const [x, y, z] = bounds;
    assert.ok(Math.min(...x) < -1.99 && Math.max(...x) > 1.99);
    assert.ok(Math.min(...z) < -1.8 && Math.max(...z) > 1.8);
    assert.ok(Math.abs(Math.min(...y)) < 0.04 && Math.abs(top - Math.max(...y)) < 0.21);
  }
  assert.equal(seen.size, n);
});

function hems(part, start, end) {
  const { skinIndex, skinWeight } = part.geometry.attributes;
  const mixed = [];
  for (let i = start; i < end; i++) {
    let sum = 0;
    let hem = 0;
    for (let j = 0; j < 4; j++) {
      const blend = skinWeight.getComponent(i, j);
      const joint = part.skeleton.bones[skinIndex.getComponent(i, j)];
      sum += blend;
      if (joint?.name.startsWith('Hem')) hem += blend;
    }
    if (hem > 0.001) {
      assert.ok(Math.abs(sum - 1) < 1e-5);
      mixed.push(i);
    }
  }
  return mixed;
}

test('free hems follow the knees without taking the boot soles with them', async () => {
  for (const id of ['frost-knight', 'iron-guard', 'blademaster', 'ranger']) {
    const { parts } = await getModel('models/' + id);
    const part = parts[0];
    const before = part.skeleton.bones.length;
    const { position } = part.geometry.attributes;
    const step = train(id, part);
    const pieces = part.skeleton.bones.slice(before);
    if (id === 'ranger') assert.equal(pieces.pop().name, 'Locks');
    assert.equal(pieces.length, 4);
    const mixed = hems(part, 0, position.count);
    assert.ok(mixed.length > 700);
    const bottom = Math.min(...Array.from({ length: position.count }, (_, i) => position.getY(i)));
    assert.ok(Math.min(...mixed.map((i) => position.getY(i))) > bottom + 0.05);
    step(0);
    const first = pieces.map((b) => b.quaternion.clone());
    step(2);
    assert.ok(pieces.some((b, i) => b.quaternion.angleTo(first[i]) > 0.01));
    step(19);
    for (const [i, bone] of pieces.entries()) assert.ok(bone.quaternion.angleTo(first[i]) < 1e-5);
  }
});

test('the guardsman mantle does not rebind sword or shield to the pelvis', async () => {
  const { m, part } = await soldier('guardsman');
  assert.ok(hems(part, 0, m.supportCount).length > 700);
  const end = part.geometry.attributes.position.count;
  assert.ok(end > m.supportCount);
  assert.equal(hems(part, m.supportCount, end).length, 0);
});

function motionKey(joints, frame, turns) {
  // Both wings can use the fixed chest as a pivot. Only a moving root consumes that joint.
  const fixed = turns.length >= 6 && turns.slice(0, 3).every((x) => x === 0);
  return joints[fixed ? 1 : 0] + '/' + frame;
}

test('each corrected joint has at most one motion for a given sample', () => {
  const actors = JSON.parse(read('native/bastion/data/bake/limbs.json'));
  assert.ok(Object.keys(actors).length > 40);
  for (const [id, tracks] of Object.entries(actors)) {
    const used = new Set();
    for (const { joints, poses } of tracks) {
      assert.equal(new Set(joints).size, 3);
      for (const [frame, ...turns] of poses) {
        const key = motionKey(joints, frame, turns);
        assert.ok(!used.has(key), id + ' ' + key);
        used.add(key);
        assert.ok(Number.isInteger(frame) && frame >= 0);
        assert.ok([1, 6, 9].includes(turns.length) && turns.every(Number.isFinite));
        if (turns.length === 9) assert.ok(Math.hypot(...turns.slice(6)) <= Math.PI);
      }
    }
  }
});

test('the shield cut unwinds the hips without moving either ankle, grip or spine', async () => {
  const key = 'guardsman';
  const { m } = await soldier(key);
  const get = (name) => m.scene.getObjectByName(name);
  const pins = ['FootL', 'FootR', 'WristL', 'WristR', 'Spine'].map(get);
  const orientation = (b) => turned(b).normalize();
  const hips = get('Pelvis');
  let peak = 0;
  let frames = 0;
  let original;
  const apply = step(key, m, (i) => {
    ++frames;
    const angle = orientation(hips).angleTo(original.q);
    if (i < 26 || i > 38) assert.ok(angle < 1e-5);
    peak = Math.max(peak, angle);
    for (const [j, b] of pins.entries()) {
      assert.ok(orientation(b).angleTo(original.rotations[j]) < 1e-5, b.name);
      assert.ok(world(b).distanceTo(original.positions[j]) < 1e-5, b.name);
    }
  });
  dressedMotion(
    m,
    separate(key, m, (i) => {
      original = { q: orientation(hips), positions: pins.map(world), rotations: pins.map(orientation) };
      apply(i);
      assert.ok(orientation(hips).angleTo(original.q) < 1e-5);
    }),
  );
  assert.equal(frames, 80);
  assert.ok(peak > 0.43 && peak < 0.451, String(peak));
});

test('the royal bind pose and all four maps have one set of charts, including the belt and spine', async () => {
  const {
    parts: [body],
  } = await dressedModel('models/plague-king');
  const { position, uv } = body.geometry.attributes;
  const indices = body.geometry.index.array;
  const p = Array.from({ length: position.count }, (_, i) =>
    body.applyBoneTransform(i, new T.Vector3().fromBufferAttribute(position, i)).applyMatrix4(body.matrixWorld),
  );
  let tiny = 0;
  let back = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const corners = Array.from(indices.subarray(i, i + 3));
    const [a, b, c] = corners.map((v) => new T.Vector2().fromBufferAttribute(uv, v));
    const paint = Math.abs(b.sub(a).cross(c.sub(a))) * 0.5;
    assert.ok(paint > 1e-10);
    const tri = new T.Triangle(...corners.map((j) => p[j]));
    const { x, y, z } = tri.getMidpoint(new T.Vector3());
    if (z >= -0.115 || Math.abs(x) >= 0.46 || y <= 0.57 || y >= 1.57) continue;
    const size = tri.getArea();
    back += size;
    if (paint < size * 0.01) tiny += size;
  }
  assert.ok(back > 1.8 && tiny < 0.005 * back);
  for (const suffix of ['', '-n', '-orm', '-lit']) assert.ok(masters.has('plague-king' + suffix));
  const shared = [...masters.keys()].filter((key) => !key.startsWith('visitor-'));
  assert.equal(shared.length, 37);
  for (const suffix of ['', '-n', '-orm']) assert.ok(masters.has('horde-U05' + suffix));
  for (const [file] of masters.values()) assert.ok(read(file).length > 1024, file);
});

test('the king keeps his hem off the heel and his fingertips above the other hand when falling', async () => {
  const id = 'plague-king';
  const m = await dressedModel('models/' + id);
  const body = m.parts[0];
  shoulders(body);
  const { position } = body.geometry.attributes;
  const point = (i) =>
    body.applyBoneTransform(i, new T.Vector3().fromBufferAttribute(position, i)).applyMatrix4(body.matrixWorld);
  const hem = Array.from({ length: position.count }, (_, i) => point(i)).findIndex(
    (p) => Math.abs(p.x) < 0.02 && p.z < -0.29 && p.y < 0.31,
  );
  assert.ok(hem >= 0);
  const joint = (name) => world(m.scene.getObjectByName(name));
  let checked = 0;
  const fitted = clear(id, m, (i) => {
    if (i === 238 || i === 253) {
      assert.ok(point(hem).distanceTo(joint('foot_r')) > 0.16);
      checked++;
    }
    if (i === 45 || i === 46) {
      const finger = joint('mixamorigLeftHandIndex3');
      assert.ok(finger.distanceTo(joint('mixamorigRightHandMiddle1')) > 0.11);
      checked++;
    }
  });
  for (const i of poses(m)) fitted(i);
  assert.equal(checked, 4);
});

function assertSide(part, i, back) {
  const { skinIndex, skinWeight } = part.geometry.attributes;
  for (let j = 0; j < 4; j++) {
    if (!skinWeight.getComponent(i, j)) continue;
    const name = part.skeleton.bones[skinIndex.getComponent(i, j)].name;
    assert.ok(name.startsWith('Hem') && name.endsWith(back ? '_1' : '_-1'), name);
  }
}
function separateHems(m, part) {
  const { position } = part.geometry.attributes;
  const count = [0, 0];
  const cloth = new Set(hems(part, 0, m.supportCount));
  for (let i = 0; i < m.supportCount; i++) {
    const p = new T.Vector3().fromBufferAttribute(position, i).applyMatrix4(part.bindMatrix);
    if (p.y < 0.21) assert.ok(!cloth.has(i));
    if (p.y > 0.53 || Math.abs(p.x) > 0.083 || Math.abs(p.z) < 0.201) continue;
    const back = p.z < 0;
    count[back ? 0 : 1]++;
    assertSide(part, i, back);
  }
  assert.ok(count.every((n) => n > 200));
}

test('the two apron panels clear the boots and follow separate hinges at the belt', async () => {
  const { m, part } = await soldier('fatty');
  separateHems(m, part);
  const joints = part.skeleton.bones.slice(-4);
  const rest = joints.map((b) => b.quaternion.clone());
  let peak = 0;
  dressedMotion(
    m,
    separate('fatty', m, (i) => {
      m.train(i);
      for (const [j, b] of joints.entries()) {
        const angle = b.quaternion.angleTo(rest[j]);
        if (j < 2) {
          assert.ok(angle < 0.326);
          peak = Math.max(peak, angle);
        }
      }
    }),
  );
  assert.ok(peak > 0.26);
});

test('the ranger draws one constant length string and clears it on release', async () => {
  const actor = () => getModel('models/ranger');
  const path = drawPath(await actor(), (p) => p);
  const body = await actor();
  const rig = JSON.parse(read('native/bastion/data/bake/rigs.json')).find((r) => r.name === 'ranger');
  const part = await mount(body, rig.props[0], 'ranger-bow');
  aim(body);
  const ids = [...new Set(part.geometry.index.array)];
  const at = (i) => part.localToWorld(new T.Vector3().fromBufferAttribute(part.geometry.attributes.position, ids[i]));
  let length;
  let drawn = 0;
  const inspect = flexBow(
    body,
    part,
  )((frame) => {
    const i = frame - 20;
    const a = at(7133);
    const b = at(7150);
    const knot = at(bow.nock);
    length ??= a.distanceTo(b);
    assert.ok(Math.abs(a.distanceTo(knot) + knot.distanceTo(b) - length) < 0.001);
    if (i >= 8 && i <= bow.release) {
      assert.ok(knot.distanceTo(path[i][0]) < 0.001);
      drawn++;
    }
    if (i === bow.release) assert.ok(a.distanceTo(b) < 0.65 * length);
    if (i > bow.release) assert.ok(Math.abs(a.distanceTo(b) - length) < 0.001);
  });
  const check = clear('ranger', body, inspect);
  sample(body, ['Attack'], 20, (i) => check(20 + i));
  assert.equal(drawn, 5);
});
