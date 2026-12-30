// Check the original sources and the fitted motion, including the per-pose equipment sockets, before packing.
import assert from 'node:assert/strict';
import { readFileSync as read } from 'node:fs';
import { test } from 'node:test';
import * as T from 'three';
import { foldNormal, getModel, sample } from '../../../experiments/godot-siege/baker.mjs';
import { dressedModel } from './bind.mjs';
import { clear } from './clearance.mjs';
import { bakedPose, overlap } from './contact.mjs';
import { unroll } from './distant.mjs';
import { ground } from './footing.mjs';
import { saddle } from './helpers.mjs';
import { drops, land } from './landing.mjs';
import { world } from './legs.mjs';
import { prepare } from './ram.mjs';
import { play } from './ram-motion.mjs';
import { normalAt, tailor } from './tailor.mjs';
import { artillery, fitBarrel } from './wardrobe.mjs';

const v = (...a) => new T.Vector3(...a);
const { toHalfFloat: encode, fromHalfFloat: decode } = T.DataUtils;
const near = (a, b, e = 0.003) => assert.ok(Math.abs(a - b) < e, `${a} outside ${b} ± ${e}`);

test('the bare ram and separate log retain distinct UV islands through both reductions', async () => {
  const { shapes, part } = await prepare();
  const [body, wood] = shapes;
  const { position, uv } = body.attributes;
  assert.ok(body.index.count > 100000 && wood.index.count > 30000);
  const n = position.count;
  for (let i = 0; i < n; i++) assert.ok(uv.getX(i) <= 0.5);
  for (let i = 0; i < wood.attributes.position.count; i++) assert.ok(wood.attributes.uv.getX(i) >= 0.5);
  const source = [...new Set(part.geometry.index.array)];
  const far = unroll('ram', source.length).meshes.map(({ ids, triangles }) => {
    const ix = new Uint32Array(triangles.buffer, triangles.byteOffset, triangles.length / 4);
    return ix.map((i) => source[ids[i]]);
  });
  for (const list of [part.geometry.index.array, ...far]) {
    let log = 0;
    for (let j = 0; j < list.length; j += 3) {
      const tool = list[j] >= n;
      assert.equal(list[j + 1] >= n, tool);
      assert.equal(list[j + 2] >= n, tool);
      if (tool) log++;
    }
    assert.ok(log > 80);
  }
});

function freed(i, bones) {
  if (i < 43 || i > 46) return;
  const hips = world(bones[0]);
  for (const hand of [15, 27]) assert.ok(world(bones[hand]).distanceTo(hips) > 0.42);
  for (const finger of [17, 29]) assert.ok(world(bones[finger]).distanceTo(hips) > 0.37);
}

function holdsBeam(i, hands) {
  if (i === 59) for (const hand of hands) assert.ok(hand.length() > 0.78);
  if (i >= 40 && i < 60) return;
  const marks = [v(0.168, -0.3, 0.268), v(0.168, -0.296, -0.268)];
  for (const [side, hand] of hands.entries()) {
    assert.ok(hand.distanceTo(marks[side]) < 0.008, `wrist ${side} at ${i}`);
  }
}

test('the ram braces with both hands, strikes on contact and drops one solid beam', async () => {
  const { m, beam, part, shapes } = await prepare();
  const positions = shapes[1].attributes.position;
  const { bones } = part.skeleton;
  const local = new T.Matrix4();
  const forward = [];
  let visited = 0;
  play(m, beam, (i) => {
    assert.equal(i, visited++);
    local.copy(beam.matrixWorld).invert();
    const hands = [15, 27].map((j) => world(bones[j]).applyMatrix4(local));
    holdsBeam(i, hands);
    freed(i, bones);
    const p = v();
    let floor = Number.POSITIVE_INFINITY;
    let end = Number.NEGATIVE_INFINITY;
    for (let k = 0; k < positions.count; k++) {
      p.fromBufferAttribute(positions, k).applyMatrix4(beam.matrixWorld);
      floor = Math.min(floor, p.y);
      end = Math.max(end, p.z);
    }
    if (i < 40 || i >= 60) assert.ok(floor > 0.82);
    if (i === 59) near(floor, 0);
    forward.push(end);
  });
  assert.equal(visited, 80);
  const cap = Math.max(...forward.slice(20, 40));
  assert.ok([30, 31].includes(forward.indexOf(cap)));
  assert.ok(cap > 1.24 && cap - forward[26] > 0.46);
});

test('the fitted wrist rotates the staff and returns the original tracks to the mixer', async () => {
  const m = await getModel('arcane/U01');
  const hand = m.scene.getObjectByName('HandR');
  const elbow = hand.parent;
  const arm = elbow.parent;
  const upper = world(arm).distanceTo(world(elbow));
  const lower = world(hand).distanceTo(world(elbow));
  const tool = new T.Group();
  const props = [];
  m.scene.traverse((n) => props.push(...(n.userData.props ?? [])));
  const holder = props.find((p) => p.bone === 'HandR');
  tool.position.fromArray(holder.at);
  hand.add(tool);
  let shift = 0;
  const adjusted = clear('visitor-arc-U01', m, () => {
    near(world(arm).distanceTo(world(elbow)), upper);
    near(world(elbow).distanceTo(world(hand)), lower);
    near(world(tool).distanceTo(world(hand)), v(...holder.at).length());
  });
  sample(m, ['Attack'], 20, (i) => {
    const start = world(tool);
    const q = hand.quaternion.clone();
    clear('visitor-arc-U01', m, () => {
      shift = Math.max(shift, start.distanceTo(world(tool)));
    })(20 + i);
    adjusted(20 + i);
    near(world(tool).distanceTo(start), 0, 0.00001);
    assert.ok(q.equals(hand.quaternion));
  });
  assert.ok(shift > 0.02);
});

function fixedVat(points, n) {
  const vat = new Uint16Array(4 * points.length * n);
  for (let i = 0; i < n; i++)
    for (const [j, xyz] of points.entries()) {
      const p = 4 * (i * points.length + j);
      vat.set(xyz.map(encode), p);
      vat[p + 3] = foldNormal(v(0, 0, 1));
    }
  return { g: { n: points.length, width: points.length, rows: 1, poses: n }, vat, stride: points.length * 4 };
}

test('a dropped staff preserves length, stops above ground and carries the spark with it', () => {
  const plan = drops['visitor-arc-U01'];
  const staff = fixedVat(
    [
      [0, 0.2, 0],
      [0, 1, 0],
      [0, 1.8, 0],
    ],
    80,
  );
  const { vat, stride } = staff;
  const owner = {
    sockets: ['staff', 'armR'],
    anchors: Array.from({ length: 80 }, () => [
      [0, decode(encode(1.8)), 0],
      [1, 1, 1],
    ]),
  };
  const start = vat.slice();
  land(staff, plan, 1.95, owner);
  assert.deepEqual(vat.slice(0, (plan.release + 1) * stride), start.slice(0, (plan.release + 1) * stride));
  assert.deepEqual(vat.slice(60 * stride), start.slice(60 * stride));
  const point = (offset) => v(...Array.from(vat.subarray(offset, offset + 3), decode));
  for (let i = plan.release + 1; i <= 59; i++) {
    const tail = point(stride * i);
    const tip = point(stride * i + 8);
    near(tail.distanceTo(tip), 1.6, 0.005);
    assert.ok(Math.min(tail.y, tip.y) >= 0);
    assert.ok(tip.distanceTo(v(...owner.anchors[i][0])) < 0.004);
    assert.deepEqual(owner.anchors[i][1], [1, 1, 1]);
  }
});

test('a torn hem is repaired on both sides of a UV seam and its split normals remain valid', () => {
  const a = fixedVat(
    [
      [0, 0, 0],
      [0.1, 0, 0],
      [0, 0.1, 0],
      [0.1, 0, 0],
      [0.2, 0.1, 0],
      [0, 1, 0],
    ],
    3,
  );
  const corners = Uint32Array.from([0, 1, 2, 3, 4, 2]);
  const { vat, stride } = a;
  const old = vat.slice(0, stride);
  for (const j of [1, 3]) vat[stride + 4 * j + 2] = encode(0.42);
  assert.equal(tailor(a.g, corners, vat, 0), 1);
  assert.deepEqual(vat.slice(0, stride), old);
  assert.deepEqual(vat.slice(2 * stride), old);
  assert.deepEqual(vat.slice(stride + 4, stride + 7), vat.slice(stride + 12, stride + 15));
  assert.ok(decode(vat[stride + 6]) < 0.3);
  for (let j = 0; j < 5; j++) near(normalAt(vat[stride + 4 * j + 3], v()).length(), 1);
});

test('a toe on the atlas boundary rises with the foot while the released beam stays on the ground', () => {
  const model = fixedVat(
    [
      [0, 0, 0],
      [0.1, 0, 0],
      [0, 0.1, 0],
      [0, 0, 0],
      [0, 0.2, 0],
      [0.2, 0, 0],
    ],
    80,
  );
  const { vat, stride } = model;
  const corners = Uint32Array.from([0, 1, 2, 3, 4, 5]);
  const uv = Float32Array.from([0.49, 0, 0.5, 0, 0.49, 1, 0.5, 0, 0.51, 0, 0.54, 1]);
  const foot = { ...model, name: 'ram', uv, corners };
  const at = stride * 47;
  for (const j of [0, 1, 2]) vat[at + 4 * j + 1] = encode(-0.09);
  const initial = vat.slice();
  assert.ok(ground(foot, [], 1));
  assert.deepEqual(vat.slice(0, 40 * stride), initial.slice(0, 40 * stride));
  for (let i = 40 * stride; i < 60 * stride; i += stride) {
    assert.deepEqual(vat.slice(i + 12, i + 24), initial.slice(i + 12, i + 24));
    near(decode(vat[i + 1]), decode(vat[i + 5]));
  }
  assert.ok(decode(vat[at + 1]) > -0.01);
});

test('the load rests on the saddle as it rises, behind the hauler’s mane', () => {
  const load = new T.Group();
  new T.Group().add(load);
  const body = new T.Mesh(new T.BoxGeometry(0.2, 0.1, 0.24, 2, 1, 2));
  body.position.set(-0.172, 0.05, 0);
  body.updateMatrixWorld(true);
  saddle(load, body);
  const { x, y } = load.position;
  assert.ok(x < -0.15 && y > 0.07 && y < 0.1);
  assert.ok(x + load.scale.x * 0.532 < 0.32);
  body.position.y += 0.12;
  body.updateMatrixWorld(true);
  load.scale.setScalar(1);
  saddle(load, body);
  near(load.position.y - y, 0.12, 0.001);
  const full = load.position.clone();
  load.scale.setScalar(0.001);
  saddle(load, body);
  assert.ok(load.position.y >= full.y && load.position.y - full.y < 0.03);
  assert.ok(Math.abs(load.position.x - full.x) < 0.003);
});

test('both contracted gun crews fire from the barrel rim at the contact between recoil samples', async () => {
  const rules = read('native/bastion/src/view/release.rs', 'utf8');
  for (const [key, id] of Object.entries(artillery)) {
    const m = await dressedModel('canyon/' + key.slice(5));
    const gun = m.parts[1];
    const socket = gun.parent;
    gun.geometry.computeBoundingBox();
    const original = gun.geometry.boundingBox.clone();
    await fitBarrel(gun, id);
    assert.equal(socket, gun.parent);
    const { position, normal, uv } = gun.geometry.attributes;
    assert.ok(position.count > 8000 && normal.count === position.count && uv.count === normal.count);
    const rim = new T.Box3();
    const axis = id === 'rifle' ? 2 : 1;
    for (let i = 0; i < position.count; i++) {
      const p = v().fromBufferAttribute(position, i);
      if (p.getComponent(axis) > 0.986) rim.expandByPoint(p);
    }
    gun.geometry.computeBoundingBox();
    near(original.min.distanceTo(gun.geometry.boundingBox.min), 0);
    near(original.max.distanceTo(gun.geometry.boundingBox.max), 0);
    const muzzle = rim.getCenter(v()).setComponent(axis, 1);
    const poses = [];
    sample(m, ['Attack'], 20, () => poses.push(muzzle.clone().applyMatrix4(gun.matrixWorld)));
    const fire = poses[10].clone().lerp(poses[11], 0.56 * 19 - 10);
    const shot = rules.split('"core:' + key + '" => ')[1].split(']')[0] + ']';
    near(fire.distanceTo(v(...JSON.parse(shot))), 0, 0.001);
    assert.ok(poses[12].z < fire.z - 0.02);
  }
});

test('the ram keeps the log outside the elbows through the strike and the first bounce', async () => {
  const { m, beam, part } = await prepare();
  beam.name = 'Beam';
  const frame = bakedPose(
    'ram',
    part,
    null,
    80,
    (cb) => play(m, beam, cb),
    (name) => {
      if (name === 'Beam') return 'wood';
      if (/ForeArm/.test(name)) return 'sleeve';
      if (/^(Spine|Chest|Pelvis|Head)/.test(name)) return 'body';
    },
  );
  for (const at of [7, 25.875, 26, 26.125, 30, 31, 41.5, 42, 42.25, 44]) {
    const { wood, sleeve, body } = frame(at);
    assert.ok(wood.length > 10000 && sleeve.length > 100 && body.length > 1000);
    assert.ok(!overlap(sleeve, wood), 'forearm in beam at ' + at);
    assert.ok(!overlap(sleeve, body), 'forearm in armour at ' + at);
  }
});
