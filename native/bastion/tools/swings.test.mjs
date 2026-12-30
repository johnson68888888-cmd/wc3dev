// Verify the actual sampled poses, including the instants between two animation frames.
import assert from 'node:assert/strict';
import { readFileSync as read } from 'node:fs';
import { test } from 'node:test';
import { inflateSync } from 'node:zlib';
import * as T from 'three';
import { fine, getModel, sample } from '../../../experiments/godot-siege/baker.mjs';
import { dressedModel } from './bind.mjs';
import { clear } from './clearance.mjs';
import { pommel } from './colossi.mjs';
import { bakedPose, overlap } from './contact.mjs';
import { world } from './legs.mjs';
import { mend } from './mend.mjs';
import { cloak, hemWeights } from './robes.mjs';
import { hands, lowerGrip, path } from './swings.mjs';

const v = (...a) => new T.Vector3(...a);
const swings = JSON.parse(read('native/bastion/data/bake/swings.json'));
const near = (a, b, tolerance = 0.00001) => assert.ok(a.distanceTo(b) < tolerance, a.toArray() + ' vs ' + b.toArray());

function pose(angle, pivot) {
  const rotation = new T.Quaternion().setFromAxisAngle(v(0, 1, 0), angle);
  return { pivot, matrix: new T.Matrix4().compose(pivot, rotation, v(1, 1, 1)) };
}
test('a long swing preserves the shaft and the grip even across a near half turn', () => {
  const a = pose(0.23, v(0.4, 1, 0.3));
  const b = pose(0.23 + (174 * Math.PI) / 180, v(0.9, 0.71, 0.5));
  const tip = v(1.8, 0, 0);
  for (const bend of [[], [0.12, 0.15, -0.2, 1]]) {
    const row = path(a, b, bend);
    near(v(...row), a.pivot);
    near(v(...row.slice(3)), b.pivot);
    const at = (t) => {
      const spin = v(...row.slice(6))
        .addScaledVector(v(...row.slice(9)), 4 * (1 - t))
        .multiplyScalar(t);
      const grip = a.pivot.clone().lerp(b.pivot, t);
      const delta = tip.clone().applyMatrix4(a.matrix).sub(a.pivot);
      const point = delta.applyAxisAngle(spin.clone().normalize(), spin.length()).add(grip);
      assert.ok(Math.abs(point.distanceTo(grip) - 1.8) < 0.00001);
      return point;
    };
    near(at(0), tip.clone().applyMatrix4(a.matrix));
    for (const t of [0.25, 0.5, 0.75]) at(t);
    near(at(1), tip.clone().applyMatrix4(b.matrix));
  }
});
test('a glove follows the same rotating grip in remapped vertex order, fading at the sleeve', () => {
  const bones = ['Wrist', 'Finger', 'Sleeve', 'Other', 'LeftSleeve'].map((name) =>
    Object.assign(new T.Bone(), { name }),
  );
  bones[0].add(bones[1]);
  bones[2].add(bones[0]);
  bones[4].add(bones[3]);
  const boneInverses = [-1, -1, 0, -1, 0].map((x) => new T.Matrix4().makeTranslation(x, 0, 0));
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute([1, 0, 0, 1, 0, 0, 1, 0, 0], 3));
  geometry.setAttribute('skinIndex', new T.Uint16BufferAttribute([0, 2, 0, 0, 1, 0, 2, 0, 3, 0, 0, 0], 4));
  geometry.setAttribute('skinWeight', new T.Float32BufferAttribute([0.25, 0.75, 0, 0, 0.5, 0.5, 0, 0, 1, 0, 0, 0], 4));
  const packed = hands({ geometry, skeleton: { bones, boneInverses } }, [1, 2, 0], ['Wrist', 'Other']);
  const buf = inflateSync(Buffer.from(packed, 'base64'));
  const result = new Float32Array(buf.buffer, buf.byteOffset, 12);
  assert.deepEqual([...result], [1, 0, 1, 0, 0, 1, 0, 1, 0.25, 0, 1, 0]);
});

test('the lower hand releases the sword during the fall and returns for the two-handed grip', async () => {
  for (const key of ['N01', 'N02']) {
    const m = await dressedModel('calamity/' + key);
    const row = swings[key === 'N01' ? 'W03' : 'W03-N02'];
    const held = lowerGrip(m, row, m.scene.getObjectByName(row.hand));
    const hands = [];
    const [fore, palm, blade] = ['ForeR', 'HandR', 'Blade'].map((k) => m.scene.getObjectByName(k));
    const hit = clear(key, m, (index) => {
      const axis = world(palm).sub(world(fore)).normalize();
      const facing = world(blade).sub(world(palm)).normalize();
      assert.ok(facing.dot(axis) > 0.08, key + ' reversed wrist at ' + index);
      if (index < 67 || index >= 87) assert.equal(held(index), false, key + ' crossing ' + index);
      if (held(index)) hands.push(index);
    });
    sample(m, ['Death'], 45, (i) => hit(i + 57));
    assert.equal(hands[0], 67);
    assert.ok(hands.length >= 18);
  }
});

test('the headsman clears both shoulder rims as his arms fold on the strike and fall', async () => {
  const id = 'R25';
  const m = await dressedModel('calamity/' + id);
  const part = m.parts[0];
  mend(part);
  const play = (cb) => {
    const show = clear(id, m, (i) => cb(i - 20));
    sample(m, ['Strike', 'Death'], 20, (j) => show(j + 20));
  };
  const faces = Uint32Array.from(part.geometry.index.array);
  const frame = bakedPose(id, part, faces, 40, play, (name) => (/^(Cap|Fore)[LR]$/.test(name) ? name : null));
  for (const at of [37.5, 47.25, 50.75, 51, 52, 54.5]) {
    const pose = frame(at - 20);
    for (const side of ['L', 'R']) {
      const plate = pose['Cap' + side];
      const arm = pose['Fore' + side];
      assert.ok(plate.length > 30 && arm.length > 30);
      assert.ok(!overlap(plate, arm), side + ' forearm clips rim at ' + at);
    }
  }
});

test('the palms turn out with the sword and scythe while the wrists come down', async () => {
  for (const [key, gear, from, to] of [
    ['R21', 'R24', 129, 149],
    ['R25', 'R26', 120, 131],
  ]) {
    const m = await dressedModel('calamity/' + key);
    const [fore, hand, handle] = ['ForeR', 'HandR', 'Held'].map((s) => m.scene.getObjectByName(s));
    const shared = lowerGrip(m, swings[gear], hand);
    const check = clear(key, m, (i) => {
      if (i < from || i > to) return;
      const approach = world(hand).sub(world(fore)).normalize();
      const palm = world(handle).sub(world(hand)).normalize();
      assert.ok(approach.dot(palm) > 0, key + ' wrist bent back at ' + i);
      assert.equal(shared(i), key === 'R25');
    });
    sample(m, ['Feat'], 44, (i) => check(i + 112));
  }
});

test('the kneeling warlock rests on the knees without a boot hauling the hem', async () => {
  const m = await dressedModel('calamity/R22');
  const part = m.parts[0];
  hemWeights(part);
  const hips = m.scene.getObjectByName('Hips');
  const check = cloak('R22', m, (i) => {
    if (i >= 50) assert.ok(Math.abs(world(hips).y - 1.91) < 0.0001);
  });
  const { skinIndex: index, skinWeight: weights, position } = part.geometry.attributes;
  const names = part.skeleton.bones.map((b) => b.name);
  const checks = new Set();
  for (let i = 0; i < index.count; i++) {
    let mass = 0;
    const set = new Set();
    for (let j = 0; j < 4; j++) {
      const w = weights.getComponent(i, j);
      const bone = names[index.getComponent(i, j)];
      assert.ok(Number.isFinite(w) && w >= 0 && bone);
      if (w > 0) set.add(bone);
      mass += w;
    }
    assert.ok(Math.abs(mass - 1) < 0.001);
    if (position.getY(i) > 1.48) continue;
    const tail = [...set].some((x) => x.startsWith('Tail'));
    const leg = [...set].some((x) => /^(Shin|Foot)/.test(x));
    assert.ok(!tail || !leg);
    if (tail) checks.add('cloth');
    if (leg) checks.add('boot');
  }
  assert.equal(checks.size, 2);
  sample(m, ['Death'], 20, (i) => check(i + 40));
});

test('only the spike below the second fist changes, with the blade and strike length intact', async () => {
  const part = (await dressedModel('calamity/W03')).parts[0];
  const { position, normal, uv } = part.geometry.attributes;
  const original = Array.from({ length: position.count }, (_, i) => v().fromBufferAttribute(position, i));
  const paint = Array.from({ length: uv.count }, (_, i) => new T.Vector2().fromBufferAttribute(uv, i));
  pommel(part);
  const reach = new T.Box3().setFromBufferAttribute(position);
  assert.ok(reach.max.y > 10.5 && reach.min.y > -2.4 && reach.min.y < -2.3);
  assert.equal(uv.count, original.length);
  for (let i = 0; i < position.count; i++) {
    const p = v().fromBufferAttribute(position, i);
    const q = original[i];
    assert.ok(new T.Vector2().fromBufferAttribute(uv, i).equals(paint[i]));
    if (q.y >= -1.54) near(p, q);
    else {
      assert.ok(p.y <= -1.54 && p.y >= q.y);
      assert.ok(Math.abs(v().fromBufferAttribute(normal, i).length() - 1) < 0.001);
    }
  }
});

test('both hands hold the spinning sword for the whole loop with the original elbow lengths', async () => {
  const key = 'blademaster';
  const m = await getModel('models/' + key);
  const spec = JSON.parse(read('native/bastion/data/bake/rigs.json')).find((r) => r.name === key).props[0];
  const frames = [];
  const point = (name) => world(m.scene.getObjectByName(name));
  const length = (side) => point('forearm_' + side).distanceTo(point('hand_' + side));
  const sizes = [length('r'), length('l')];
  const press = clear(key, m, (i) => {
    const grips = [];
    for (const [j, s] of ['r', 'l'].entries()) {
      const palm = m.scene.getObjectByName('hand_' + s);
      const at = palm.localToWorld(v(...spec.pos));
      const fore = point('forearm_' + s);
      const direction = world(palm).sub(fore).normalize();
      assert.ok(direction.dot(at.clone().sub(world(palm)).normalize()) > 0.3, s + ' wrist at ' + i);
      assert.ok(Math.abs(length(s) - sizes[j]) < 0.002, s + ' reach at ' + i);
      grips.push(at);
    }
    const hand = m.scene.getObjectByName('hand_r');
    const along = v(...spec.up)
      .normalize()
      .applyQuaternion(hand.getWorldQuaternion(new T.Quaternion()));
    near(grips[0].clone().addScaledVector(along, -0.163), grips[1], 0.001);
    frames.push(grips[0].addScaledVector(along, 1.26));
  });
  sample(m, ['Spin'], 20, (i) => press(i + 100));
  assert.equal(frames.length, 20);
  near(frames[0], frames.at(-1), 0.01);
  for (let i = 1; i < frames.length; i++) assert.ok(frames[i].distanceTo(frames[i - 1]) < 0.18);
});

test('the frost knight keeps the second wrist beside the grip through both fast cuts and the slam', async () => {
  const key = 'frost-knight';
  const rig = JSON.parse(read('native/bastion/data/bake/rigs.json')).find((row) => row.name === key);
  const m = await getModel('models/' + key);
  const grip = swings['frost-sword'];
  assert.equal(grip.twoHanded, true);
  assert.equal(grip.support, 'hand_l');
  assert.equal(grip.hand, rig.props[0].bone);
  const right = m.scene.getObjectByName(grip.hand);
  const left = m.scene.getObjectByName(grip.support);
  const axis = v(...rig.props[0].up).normalize();
  const start = v(...rig.props[0].pos);
  const wrists = [];
  const pose = clear(key, m, (i) => {
    wrists[i] = right.worldToLocal(world(left)).sub(start);
  });
  sample(m, ['Walk', 'Attack', 'Die', 'Idle', 'Slam'], 20, pose);
  assert.deepEqual(Object.keys(grip.turns).map(Number), [22, 28, 86]);
  for (const i of [22, 28, 86]) {
    // The shader blends the two wrists in the moving grip's local coordinates.
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const delta = wrists[i].clone().lerp(wrists[i + 1], t);
      const span = -delta.dot(axis);
      assert.ok(span >= 0.18 && span <= 0.28);
      const radius = delta.addScaledVector(axis, span).length();
      assert.ok(radius > 0.05 && radius < 0.09);
    }
  }
});

test('the free claw and both dragon paws travel around the breastplate through the turn', async () => {
  for (const [key, url, at] of [
    ['horde-H04', 'legion/H04', 29],
    ['visitor-J2', 'sky/J2', 28],
  ]) {
    const m = await dressedModel(url);
    m.owner = key;
    const part = m.parts[0];
    mend(part);
    const hand = key === 'horde-H04';
    const faces = hand ? Uint32Array.from(part.geometry.index.array) : fine(part, 44000);
    const group = (bone) => {
      if (/^(Chest|Head|Spine|Waist)$/.test(bone)) return 'body';
      if (hand ? /^(Hand|Fore|Twist|Thumb.|Pinky.|Index.|Mid.|Ring.)L$/.test(bone) : /^(Fore|Hand)[RL]$/.test(bone))
        return 'arm';
    };
    const paint = (cb) => sample(m, ['Walk', 'Attack'], 20, clear(key, m, cb));
    assert.equal(swings[key].pivot, hand ? 'HandL' : 'Chest');
    const frame = bakedPose(key, part, faces, 40, paint, group, m);
    for (let j = 0; j <= 16; j++) {
      const f = at + j / 16;
      const { arm, body } = frame(f);
      assert.ok(arm.length > 30 && body.length > 120);
      assert.ok(!overlap(arm, body), key + ' at ' + f);
    }
  }
});
