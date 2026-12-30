// Check cast timing and arm clearance against the same grip and pose data used in the native build.
import assert from 'node:assert/strict';
import { readFileSync as read } from 'node:fs';
import { test } from 'node:test';
import * as T from 'three';
import { fine, sample } from '../../../experiments/godot-siege/baker.mjs';
import { dressedModel } from './bind.mjs';
import { clear } from './clearance.mjs';
import { bakedPose, overlap } from './contact.mjs';
import { fingers } from './fingers.mjs';
import { mend } from './mend.mjs';
import { poisedCast } from './tide-motion.mjs';

const v = (...a) => new T.Vector3(...a);
const swings = JSON.parse(read('native/bastion/data/bake/swings.json'));

function casters() {
  const lines = read('native/bastion/data/core/rules.jsonl', 'utf8').trim().split('\n').map(JSON.parse);
  const rule = (key) => lines.find((row) => row.key === 'core:' + key).value;
  const rows = rule('tide').fighters.filter((f) => ['core:visitor-QE', 'core:visitor-PB'].includes(f.unit));
  const result = rows.map((f) => [f.unit.slice(5), 'tide/' + f.unit.slice(13), [f.blow, ...f.skills]]);
  for (const f of rule('arcane').kin) {
    const id = f.unit.slice('core:visitor-arc-'.length);
    if (!['F1', 'E01S', 'E02R', 'U01', 'U02', 'U03', 'U04'].includes(id)) continue;
    result.push([f.unit.slice(5), 'arcane/' + id, f.clips.map((d) => ({ ...d, clip: d.act, tip: d.at }))]);
  }
  return result;
}

async function caster(key, url, deeds) {
  const m = await dressedModel(url);
  mend(m.parts[0]);
  m.deeds = deeds;
  m.owner = key;
  poisedCast(m);
  return m;
}

test('the free sleeve clears the torso and raised wrists pass outside both crowns', async () => {
  const checks = {
    'visitor-PB': [18000, 'L', [29.33, 29.4, 29.5, 29.6, 29.75]],
    'visitor-QE': [44000, 'R', [175.5, 176, 178.25, 180.5, 181.5]],
    'visitor-arc-F1': [44000, 'R', [98.5, 98.65, 100, 107.5, 112, 130.25]],
  };
  for (const [key, url, deeds] of casters()) {
    if (!checks[key]) continue;
    const [budget, side, times] = checks[key];
    const m = await caster(key, url, deeds);
    const part = m.parts[0];
    const mount = m.scene.getObjectByName('actor').userData.props[0];
    const weapon = (await dressedModel(url.split('/')[0] + '/' + mount.id)).parts[0];
    const faces = fingers(key, part, fine(part, budget), { mount, weapon });
    const special = deeds.filter((d) => d.base >= 80);
    const clips = ['Walk', 'Attack', 'Death', 'Idle', ...special.map((d) => d.clip)];
    const lengths = [20, 20, 20, 20, ...special.map((d) => d.frames)];
    const bake = (cb) => sample(m, clips, lengths, clear(key, m, cb));
    const frame = bakedPose(
      key,
      part,
      faces,
      lengths.reduce((a, b) => a + b),
      bake,
      (name) => {
        if (name.endsWith(side) && /^(Fore|Twist|Hand|Index|Mid|Thumb|Pinky|Ring)/.test(name)) return 'arm';
        if (side === 'L' && name.startsWith('SleeveL')) return 'arm';
        if (side === 'L' ? /^(Chest|Spine|Hips)/.test(name) : name === 'Head') return 'body';
      },
    );
    for (const t of times) {
      // Only the casting hand follows the curved weapon path between fast keys.
      if (side === 'R' && !Number.isInteger(t)) assert.equal(swings[key + '-weapon0']?.turns[Math.floor(t)], undefined);
      const { arm, body } = frame(t);
      assert.ok(arm.length > 50 && body.length > 100);
      assert.ok(!overlap(arm, body), key + ' at ' + t);
    }
  }
});

test('nine casters place the crystal at all forty projectile origins on the simulation clock', async () => {
  let count = 0;
  for (const [key, url, deeds] of casters()) {
    const m = await caster(key, url, deeds);
    const prop = m.scene.getObjectByName('actor').userData.props[0];
    const hand = m.scene.getObjectByName(prop.bone);
    const tip = v(...prop.at).addScaledVector(v(...prop.along).normalize(), prop.top);
    for (const d of deeds) {
      const positions = [];
      const get = clear(key, m, () => positions.push(hand.localToWorld(tip.clone())));
      sample(m, [d.clip], d.frames, (i) => get(i + d.base));
      for (const [j, t] of d.hits.entries()) {
        const f = (t / d.seconds) * (d.frames - 1);
        const i = Math.floor(f);
        const a = positions[i];
        const b = positions[i + 1] ?? a;
        if (Math.abs(f - Math.round(f)) > 0.00001) assert.equal(swings[key + '-weapon0']?.turns[i + d.base], undefined);
        const miss = a
          .clone()
          .lerp(b, f - i)
          .distanceTo(v(...d.tip[j]));
        assert.ok(miss < 0.001, `${key} missed at ${d.base + f} by ${miss}`);
        count++;
      }
    }
  }
  assert.equal(count, 40);
});
