// Every style of the shared walk on one plain skeleton: the feet stay where they land, the legs carry, the arms swing
// against them. And a hand on a hilt that is folded like a hinge comes straight.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as T from 'three';
import { wrong } from './gait-check.mjs';
import { world } from './legs.mjs';
import { stroll } from './stroll.mjs';
import { STYLES, WALKERS } from './stroll-forms.mjs';
import { unfold, wrists } from './wrist.mjs';

const POSES = 20;
const SPEED = 1.3;
/** Name, carrier and place against it, of a body 1.8 m tall that looks along +z. */
const JOINTS = [
  ['Hips', null, [0, 0.92, 0]],
  ['Spine', 'Hips', [0, 0.2, 0]],
  ['Chest', 'Spine', [0, 0.2, 0]],
  ['Neck', 'Chest', [0, 0.2, 0]],
  ['Head', 'Neck', [0, 0.1, 0]],
  ...[
    ['L', 1],
    ['R', -1],
  ].flatMap(([s, x]) => [
    [`UpperArm${s}`, 'Chest', [0.2 * x, 0.12, 0]],
    [`Forearm${s}`, `UpperArm${s}`, [0.04 * x, -0.28, 0]],
    [`Hand${s}`, `Forearm${s}`, [0, -0.26, 0.03]],
    [`Thigh${s}`, 'Hips', [0.1 * x, -0.04, 0]],
    [`Shin${s}`, `Thigh${s}`, [0, -0.41, 0.03]],
    [`Foot${s}`, `Shin${s}`, [0, -0.39, -0.03]],
  ]),
];
function body() {
  const bones = new Map();
  const root = new T.Group();
  for (const [name, over, at] of JOINTS) {
    const b = new T.Bone();
    b.name = name;
    b.position.set(...at);
    (bones.get(over) ?? root).add(b);
    bones.set(name, b);
  }
  root.updateMatrixWorld(true);
  return { root, list: [...bones.values()], find: (n) => bones.get(n) };
}
const read = (list) => list.map((b) => ({ p: b.position.clone(), q: b.quaternion.clone(), s: b.scale.clone() }));
function write({ root, list }, pose) {
  for (const [k, b] of list.entries()) {
    b.position.copy(pose[k].p);
    b.quaternion.copy(pose[k].q);
  }
  root.updateMatrixWorld(true);
}
/** An old clip as poor as they come: legs like a pair of compasses that only lift the foot on its way ahead. */
function compasses(one) {
  const rest = read(one.list);
  return Array.from({ length: POSES }, (_, f) => {
    write(one, rest);
    const at = (2 * Math.PI * f) / (POSES - 1);
    const s = Math.cos(at);
    one.find('ThighL').rotation.x = -0.4 * s;
    one.find('ThighR').rotation.x = 0.4 * s;
    one.find('ShinL').rotation.x = 0.9 * Math.max(0, -Math.sin(at));
    one.find('ShinR').rotation.x = 0.9 * Math.max(0, Math.sin(at));
    return read(one.list);
  });
}
function walk(how) {
  const one = body();
  const poses = compasses(one);
  const put = { read: () => read(one.list), write: (pose) => write(one, pose), meshes: [] };
  stroll(one.list, poses, how, SPEED, put);
  return poses.map((pose) => {
    write(one, pose);
    return Object.fromEntries(one.list.map((b) => [b.name, world(b)]));
  });
}
const bend = (p, s) =>
  p[`Shin${s}`]
    .clone()
    .sub(p[`Thigh${s}`])
    .angleTo(p[`Foot${s}`].clone().sub(p[`Shin${s}`])) *
  (180 / Math.PI);
const span = (v) => Math.max(...v) - Math.min(...v);

for (const [name, how] of Object.entries(STYLES))
  test(`the ${name} walks on legs that carry`, () => {
    const poses = walk({ ...how, lame: undefined });
    const names = JOINTS.map(([n]) => n);
    assert.ok(
      !wrong(
        'Walk',
        names,
        poses.map((p) => names.map((n) => p[n].toArray())),
      ),
    );
    // What stands flat moves back evenly: it is the ground that moves.
    const ground = Math.min(...poses.flatMap((p) => [p.FootL.y, p.FootR.y]));
    const steps = [];
    for (let f = 0; f < POSES - 1; f++)
      if (poses[f].FootL.y < ground + 0.006 && poses[f + 1].FootL.y < ground + 0.006)
        steps.push(poses[f].FootL.z - poses[f + 1].FootL.z);
    assert.ok(steps.length > 0, 'it never stands flat');
    assert.ok(span(steps) < 0.02, `it slides by ${span(steps).toFixed(3)}`);
    // Above a foot under the hips the knee is nearly straight, unless it runs.
    const passing = poses.filter((p) => p.FootL.y < ground + 0.006).map((p) => bend(p, 'L'));
    if (!how.run) assert.ok(Math.min(...passing) < 32, `its knee stays bent at ${Math.min(...passing).toFixed(0)}`);
    const high = span(poses.map((p) => p.Hips.y));
    assert.ok(high > 0.005 && high < 0.14, `its hips move by ${high.toFixed(3)}`);
  });

test('every body names a pace, a sway and a swing', () => {
  for (const [key, how] of Object.entries(WALKERS))
    for (const k of ['long', 'wide', 'bob', 'knee', 'arm', 'yaw', 'counter'])
      assert.ok(Number.isFinite(how[k]), `${key} lacks ${k}`);
});

/** An arm that hangs down, a fist folded back by `fold` degrees and a sword in it. */
function armed(fold) {
  const root = new T.Group();
  const add = (name, over, at) => {
    const b = new T.Bone();
    b.name = name;
    b.position.set(...at);
    over.add(b);
    return b;
  };
  const chest = add('Chest', root, [0, 1.4, 0]);
  const upper = add('UpperR', chest, [-0.2, 0, 0]);
  const fore = add('ForeR', upper, [0, -0.3, 0.02]);
  const hand = add('HandR', fore, [0, -0.28, 0.05]);
  const held = add('Held', hand, [0, -0.1, 0]);
  root.updateMatrixWorld(true);
  const skeleton = new T.Skeleton([chest, upper, fore, hand, held]);
  hand.rotation.x = fold * (Math.PI / 180);
  root.updateMatrixWorld(true);
  return { m: { owner: 'R21', scene: root, parts: [{ skeleton }] }, hand, fore, held };
}
const folded = ({ hand }) => 2 * Math.acos(Math.min(1, Math.abs(hand.quaternion.w))) * (180 / Math.PI);

test('at rest the wrist comes straight and the sword goes with it', () => {
  const one = armed(80);
  const before = world(one.held);
  unfold(wrists(one.m), 1);
  assert.ok(folded(one) < 40, `still folded by ${folded(one).toFixed(0)}`);
  assert.ok(world(one.held).distanceTo(before) > 0.02);
});
test('in a blow the blade keeps its bearing', () => {
  const one = armed(80);
  const before = one.held.getWorldQuaternion(new T.Quaternion());
  unfold(wrists(one.m), 0);
  assert.ok(before.angleTo(one.held.getWorldQuaternion(new T.Quaternion())) < 0.01);
});
test('a straight wrist is left alone', () => {
  const one = armed(10);
  const before = one.hand.quaternion.clone();
  unfold(wrists(one.m), 1);
  assert.ok(before.angleTo(one.hand.quaternion) < 0.01);
});
