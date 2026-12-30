// Check both hands and the original bind lengths, not just the point held by the dominant hand.
import assert from 'node:assert/strict';
import { readFileSync as read } from 'node:fs';
import { test } from 'node:test';
import * as T from 'three';
import { fine, getModel, sample } from '../../../experiments/godot-siege/baker.mjs';
import { dressedModel } from './bind.mjs';
import { clear } from './clearance.mjs';
import { bakedPose, overlap } from './contact.mjs';
import { drops } from './landing.mjs';
import { world } from './legs.mjs';
import { mend } from './mend.mjs';
import { flights, poised, windup } from './tide-motion.mjs';

const v = (...args) => new T.Vector3(...args);
const near = (a, b, eps = 0.00008) => assert.ok(Math.abs(a - b) < eps, `expected ${a} within ${eps} of ${b}`);
const load = (key) => JSON.parse(read('native/bastion/data/bake/' + key + '.json'));
const fitted = load('grasp');
const braced = load('brace');

function gripPoint(point, pose, brace, side) {
  const start = 1 + 4 * side;
  const goal = point.clone();
  if (!side) goal.y -= pose?.[16] ?? 0;
  if (brace) {
    goal.applyAxisAngle(v(0, 1, 0), brace[start + 1]);
    goal.y += brace[start];
  }
  return goal;
}

function lengths(m, bones) {
  const s = m.parts[0].skeleton;
  const bind = bones.map((b) => v().setFromMatrixPosition(s.boneInverses[s.bones.indexOf(b)].clone().invert()));
  return [bind[0].distanceTo(bind[1]), bind[1].distanceTo(bind[2])];
}

function checkGrip(key, frame, before, now, releases) {
  const pose = fitted[key].find((r) => r[0] === frame);
  const brace = braced[key]?.find((r) => r[0] === frame);
  const compare = (point, start, side) => {
    const goal = gripPoint(start, pose, brace, side);
    const error = point.distanceTo(goal);
    assert.ok(error < 0.0001, key + ' at ' + frame + ' side ' + side + ' error ' + error);
  };
  compare(now.first, before.first, 1);
  if (before.second && (pose?.[17] ?? 1) === 1) {
    compare(now.point, before.point, 0);
  } else if (before.second) {
    assert.equal(key, 'R25');
    assert.ok(Math.hypot(now.point.x, now.point.z + 0.36) > 0.05);
    releases.push(frame);
  }
  if (before.second && key === 'R25') assert.ok(now.first.y - now.point.y >= 0.754);
}

function heldInBothHands(key, m, clip, releases) {
  const blade = m.scene.getObjectByName(key === 'R25' ? 'Held' : 'Blade');
  const getSide = (side) => ['Upper', 'Fore', 'Hand'].map((label) => m.scene.getObjectByName(label + side));
  const left = getSide('L');
  const right = getSide('R');
  const size = ([a, b, c]) => [world(a).distanceTo(world(b)), world(b).distanceTo(world(c))];
  const grip = (hand) => blade.worldToLocal(world(hand));
  const testHand = () => {
    const point = grip(left[2]);
    // Wrist in sword space, or the moving wrist on the scythe's long handle.
    const second =
      key === 'R25'
        ? Math.hypot(point.x, point.z + 0.36) < 0.07 && point.y < -0.3
        : point.distanceTo(v(0.02, -1.17, -0.97)) < 0.025;
    return { point, second, first: grip(right[2]), lengths: [...size(right), ...size(left)] };
  };
  const bind = [...lengths(m, right), ...lengths(m, left)];
  const adjusted = new Set(fitted[key].map((r) => r[0]));
  let closed = 0;
  sample(m, [clip.key], clip.frames, (j) => {
    const before = testHand();
    const scale = [...right, ...left].map((b) => b.scale.clone());
    clear(key, m, () => {
      const now = testHand();
      const frame = j + clip.start;
      checkGrip(key, frame, before, now, releases);
      if (before.second) closed++;
      const goal = adjusted.has(clip.start + j) ? bind : before.lengths;
      for (const [i, len] of goal.entries()) near(now.lengths[i], len, 0.0005);
    })(j + clip.start);
    for (const [i, b] of [...right, ...left].entries()) assert.ok(b.scale.equals(scale[i]));
    near(grip(left[2]).distanceTo(before.point), 0, 0.00001);
  });
  return closed;
}

function angleLimit(name, i, window) {
  if (name === 'visitor-QE' && [27, 28, 34, 35].includes(i)) return 2.61;
  const [from, to, max] = window ?? [];
  return i >= from && i <= to ? max : 0.8;
}

test('every clearance key has a unique sampled pose and preserves the authored release windows', () => {
  // The authored wrist reversals below replace part of a stroke. Ordinary nudges stay under 0.8 radians.
  const turns = {
    R21: [129, 143, 2.89],
    'visitor-arc-E01S': [108, 111, 2.87],
    N01: [93, 101, 2.18],
    N02: [93, 101, 2.18],
  };
  for (const [name, curve] of Object.entries(load('clearance'))) {
    let prev = -1;
    for (const [i, ...channels] of curve) {
      assert.ok(Number.isInteger(i) && i > prev, name);
      assert.equal(channels.length, 6);
      assert.ok(channels.every(Number.isFinite));
      if (drops[name]) assert.ok(i <= drops[name].release || i >= 60, name);
      const limit = angleLimit(name, i, turns[name]);
      assert.ok(Math.hypot(...channels.slice(0, 3)) < limit, name + '/' + i);
      prev = i;
    }
  }
});

test('both wrists follow the greatsword and the scythe through two-handed clips', async () => {
  const units = read('native/bastion/data/core/units.jsonl', 'utf8').trim().split('\n').map(JSON.parse);
  for (const key of ['N01', 'N02', 'R25']) {
    const m = await getModel('calamity/' + key);
    const clips =
      key === 'R25'
        ? [
            { key: 'Walk', start: 0, frames: 20 },
            { key: 'Strike', start: 20, frames: 20 },
            { key: 'Death', start: 40, frames: 20 },
            { key: 'Idle', start: 60, frames: 20 },
            { key: 'Strike', start: 80, frames: 32 },
            { key: 'Feat', start: 112, frames: 44 },
            { key: 'Emerge', start: 156, frames: 24 },
          ]
        : units.find((u) => u.art === key).lord.clips;
    const releases = [];
    const total = clips.reduce((n, clip) => n + heldInBothHands(key, m, clip, releases), 0);
    assert.deepEqual(releases, key === 'R25' ? [22, 35, 83, 104, 105, 114, 150, 151] : []);
    assert.equal(total, { N01: 133, N02: 78, R25: 75 }[key], key);
  }
});

test('the old form holds the sword still for the handover to the new form', () => {
  const { N01, N02 } = load('clearance');
  // Shroud turns the blade against the wearer. During Arise the new hand reaches for that same hilt.
  assert.ok(N01.every(([f]) => f < 413 || f >= 440));
  assert.ok(N02.every(([f]) => f < 443 || f >= 462));
  assert.ok(fitted.N01.every(([f]) => f < 413 || f >= 440));
  assert.ok(fitted.N02.every(([f]) => f < 443 || f >= 462));
});

test('the closed fist rolls around the parasol without reversing the wrist or stretching the elbow', async () => {
  const m = await getModel('calamity/V12');
  const [arm, elbow, hand, rod, cuff] = ['UpperR', 'ForeR', 'HandR', 'Held', 'CuffR'].map((k) =>
    m.scene.getObjectByName(k),
  );
  const units = read('native/bastion/data/core/units.jsonl', 'utf8').trim().split('\n').map(JSON.parse);
  const clips = units.find((u) => u.art === 'V12').lord.clips;
  let count = 0;
  for (const c of clips.filter((c) => m.animations.some((a) => a.name === c.key))) {
    sample(m, [c.key], c.frames, (f) => {
      const point = rod.worldToLocal(world(hand));
      const start = world(cuff);
      const upper = world(arm).distanceTo(world(elbow));
      const lower = world(elbow).distanceTo(world(hand));
      clear('V12', m, () => {
        const wrist = world(hand);
        const grip = rod.worldToLocal(wrist.clone());
        near(grip.y, point.y);
        near(grip.length(), point.length());
        near(world(arm).distanceTo(world(elbow)), upper);
        near(world(elbow).distanceTo(wrist), lower);
        const bend = wrist.clone().sub(world(elbow)).angleTo(world(rod).sub(wrist));
        assert.ok(bend < 1.78, c.key + ' wrist ' + f + ' ' + bend);
        count++;
      })(f + c.start);
      near(world(cuff).distanceTo(start), 0);
    });
  }
  assert.equal(count, 382);
});

test('the returning spear leaves the hand between the two impact beats of each throw', () => {
  const rules = read('native/bastion/data/core/rules.jsonl', 'utf8').trim().split('\n').map(JSON.parse);
  const tide = rules.find((r) => r.key === 'core:tide').value;
  const hunter = tide.fighters.find((a) => a.unit === 'core:visitor-HB');
  const [blow, pierce] = flights([hunter.blow, ...hunter.skills]);
  near(blow[0], 30.205714);
  near(blow[1], 34.765714);
  near(pierce[0], 96);
  near(pierce[1], 101);
  for (const f of tide.fighters) {
    if (f.keep && f !== hunter) assert.equal(flights([f.blow, ...f.skills]).length, 0);
  }
});

function tideFor(key) {
  const rules = read('native/bastion/data/core/rules.jsonl', 'utf8').trim().split('\n').map(JSON.parse);
  const tide = rules.find((r) => r.key === 'core:tide').value;
  const f = tide.fighters.find((row) => row.unit === 'core:visitor-' + key);
  return [f.blow, ...f.skills];
}

async function tideActor(id, loader = getModel) {
  const m = await loader('tide/' + id);
  m.deeds = tideFor(id);
  if (id === 'T1') windup(m);
  else poised(m);
  const p = m.scene.getObjectByName('actor').userData.props[0];
  const hand = m.scene.getObjectByName(p.bone);
  m.haft = new T.Group();
  m.haft.position.fromArray(p.at);
  m.haft.quaternion.setFromUnitVectors(v(0, 1, 0), v(...p.along).normalize());
  hand.add(m.haft);
  return { m, p };
}

test('the hammer and returning spear meet the simulation at every contact, including fractional poses', async () => {
  for (const id of ['HB', 'T1']) {
    const { m, p } = await tideActor(id);
    for (const d of m.deeds) {
      const positions = [];
      const pose = clear('visitor-' + id, m, () => positions.push(m.haft.localToWorld(v(0, p.top, 0))));
      sample(m, [d.clip], d.frames, (i) => pose(i + d.base));
      for (const [j, t] of d.hits.entries()) {
        const at = (t / d.seconds) * (d.frames - 1);
        const i = Math.floor(at);
        const point = positions[i].clone().lerp(positions[i + 1], at - i);
        near(point.distanceTo(v(...d.tip[j])), 0, 0.004);
      }
    }
  }
});

test('both gauntlets stay closed around the sliding hammer during the overhead blow', async () => {
  const { m, p } = await tideActor('T1');
  const d = m.deeds[1];
  const [hand, other] = ['HandR', 'HandL'].map((name) => m.scene.getObjectByName(name));
  const reflect = (a) => v(...a).multiply(v(1, 1, -1));
  const check = clear('visitor-T1', m, (i) => {
    if (i < 86 || i > 102) return;
    const right = m.haft.worldToLocal(hand.localToWorld(v(...p.at)));
    const left = m.haft.worldToLocal(other.localToWorld(reflect(p.at)));
    near(Math.hypot(right.x, right.z, left.x, left.z), 0, 0.001);
    const gap = right.y - left.y;
    assert.ok(gap > 0.41 && gap < 0.68, 'grip spacing ' + i + ' ' + gap);
    const local = reflect(p.along).transformDirection(other.matrixWorld);
    near(local.angleTo(v(0, 1, 0).transformDirection(m.haft.matrixWorld)), 0, 0.001);
  });
  sample(m, [d.clip], d.frames, (f) => check(f + d.base));
});

test('the bracers clear each other, the body and the shoulder plates between hammer keys', async () => {
  const { m } = await tideActor('T1', dressedModel);
  const part = m.parts[0];
  mend(part);
  // The baked cloth and the lower rim of the armour move together after skinning.
  const key = 'visitor-T1';
  const n = m.deeds[1].frames;
  const clips = ['Walk', 'Attack', 'Death', 'Idle', 'Slam'];
  const bake = (cb) => sample(m, clips, [20, 20, 20, 20, n], clear(key, m, cb));
  const frame = bakedPose(key, part, fine(part, 26000), 80 + n, bake, (name) => {
    if (/^(Fore|Twist|Hand|Index|Mid|Thumb|Pinky|Ring)/.test(name)) return name.at(-1);
    if (/^(Castle|Chest|Thigh|Head)/.test(name)) return 'body';
  });
  for (const at of [84, 85.8, 92.25, 94 + 2 / 3, 95, 97.5, 101, 102.125]) {
    const { L, R, body } = frame(at);
    assert.ok(L.length > 50 && R.length > 50 && body.length > 100);
    assert.ok(!overlap(L, R), 'intersecting gauntlets at ' + at);
    assert.ok(!overlap(L, body), 'left bracer at ' + at);
    assert.ok(!overlap(R, body), 'right bracer at ' + at);
  }
});
