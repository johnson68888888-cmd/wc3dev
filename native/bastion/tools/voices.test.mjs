// A unit without a voice stops the whole bake at its last step. Here it shows at once.
import assert from 'node:assert/strict';
import { readFileSync as read } from 'node:fs';
import { test } from 'node:test';
import { SFX_BODIES } from '../../../games/bastion3d/src/assets/sfx/sfx-bodies.ts';
import { SFX_COMBAT } from '../../../games/bastion3d/src/assets/sfx/sfx-combat.ts';
import { voices } from './voices.mjs';

test('every unit has its sounds, and they are recorded', () => {
  const units = read('native/bastion/data/core/units.jsonl', 'utf8').trim().split('\n').map(JSON.parse);
  const cast = voices(units);
  assert.equal(cast.length, units.length);
  for (const { uid, step, wound, die, attack, impact } of cast) {
    for (const key of [step, wound, die]) assert.ok(SFX_BODIES[key], `${uid}: ${key}`);
    for (const key of [attack, impact]) assert.ok(SFX_COMBAT[key], `${uid}: ${key}`);
  }
});
