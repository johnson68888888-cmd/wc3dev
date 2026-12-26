// Atlas integrity, spoken replies and the boundary between intelligible dialogue and creature sounds.
import type { SfxAtlas } from '@wc3dev/sfx';
import { expect, test } from 'vitest';
import { SFX_ATLAS } from '../assets/sfx/sfx-atlas.ts';
import { SFX_BODIES } from '../assets/sfx/sfx-bodies.ts';
import { SFX_COMBAT } from '../assets/sfx/sfx-combat.ts';
import { SFX_LANDSCAPE } from '../assets/sfx/sfx-landscape.ts';
import { SFX_SIGNALS } from '../assets/sfx/sfx-signals.ts';
import { SFX_VOICES_EN } from '../assets/sfx/sfx-voices-en.ts';
import { SFX_WORKS } from '../assets/sfx/sfx-works.ts';
import { ACK } from '../data/ack.ts';
import { BDEF } from '../data/buildings.ts';
import { GUARD_KEY } from '../data/hall-posts.ts';
import { HORDE_CREATURE_KEYS, HORDE_SPEAKING_KEYS } from '../data/horde-ack.ts';
import { HELPERS } from '../data/horde-industry.ts';
import { HOST } from '../data/legion.ts';
import { SKILL_KEYS } from '../data/skills.ts';
import { replySample } from './sound.ts';

const banks: SfxAtlas[] = [SFX_ATLAS, SFX_BODIES, SFX_COMBAT, SFX_LANDSCAPE, SFX_SIGNALS, SFX_WORKS, SFX_VOICES_EN];
const modes = ['select', 'order'] as const;
const creatures = [
  ...HORDE_CREATURE_KEYS,
  ...Object.keys(HELPERS),
  'wolf',
  'bear',
  'ghoul',
  'F02',
  'F06',
  'F08',
  'tomb-oak',
  'tusk-boar',
  'crown-stag',
  'web-spider',
  'iron-stag-beetle',
  'caravan-yak',
  'fallen-emperor',
];

test('independent atlases never mask one another or overlap cuts', () => {
  const seen = new Set<string>();
  for (const bank of banks) {
    let end = 0;
    for (const [key, slices] of Object.entries(bank)) {
      expect(seen.has(key), key).toBe(false);
      seen.add(key);
      expect(slices.length).toBeGreaterThan(0);
      for (const [start, duration] of slices) {
        expect(start, key).toBeGreaterThanOrEqual(end);
        expect(duration, key).toBeGreaterThan(0);
        end = start + duration;
      }
    }
  }
});

test('all buildings, hero spells, units, guards and transformations have recorded sounds', () => {
  for (const key of Object.keys(BDEF)) expect(Object.hasOwn(SFX_WORKS, `select-${key}`), key).toBe(true);
  for (const key of SKILL_KEYS) expect(Object.hasOwn(SFX_COMBAT, `cast-${key}`), key).toBe(true);
  const names = [...Object.keys(ACK), ...Object.values(GUARD_KEY), ...HOST.map((u) => u.id), ...HORDE_SPEAKING_KEYS];
  for (const name of names)
    for (const mode of modes) {
      const key = replySample(name, mode);
      expect(Object.hasOwn(SFX_VOICES_EN, key) || Object.hasOwn(SFX_BODIES, key), key).toBe(true);
    }
});

test('undead and animals answer with their own body sounds', () => {
  for (const name of creatures)
    for (const mode of modes) {
      const key = `unit-${name}-${mode}`;
      expect(replySample(name, mode)).toBe(key);
      expect(Object.hasOwn(SFX_BODIES, key), key).toBe(true);
    }
  expect(replySample('father', 'select')).toBe('en:father:select');
  expect(replySample('F04', 'order')).toBe('en:F04:order');
  expect(replySample('pale-widow', 'order')).toBe('unit-pale-widow-order');
  expect(SFX_VOICES_EN['en-father-knell']).toHaveLength(1);
});

test('the first atlas holds wordless calls only: no acknowledgement of a speaking character is left in it', () => {
  const calls = Object.keys(SFX_ATLAS).filter((key) => key.startsWith('ack:'));
  for (const key of calls) expect(creatures, key).toContain(key.split(':')[1]);
  for (const name of ['king', 'champion', 'leader', 'witch', 'elite', 'ghoul'])
    expect(Object.hasOwn(SFX_ATLAS, `ack:${name}:select`), name).toBe(false);
});

test('a character without a recorded line answers with its own body and equipment sounds', () => {
  for (const name of ['hero', 'blademaster', 'ogre'])
    for (const mode of modes) expect(replySample(name, mode)).toBe(`unit-${name}-${mode}`);
  expect(replySample('firebearer', 'select')).toBe('unit-firebearer-select');
  expect(replySample('firebearer', 'order')).toBe('en:firebearer:order');
});
