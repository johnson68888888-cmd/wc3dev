// Check the grimoire's two physical attacks and all three arcane coronations against the shipped atlas.
import { expect, test } from 'vitest';
import { SFX_COMBAT } from '../assets/sfx/sfx-combat.ts';
import { ARCANE_MOVES, arcaneNote } from './arcane-sound.ts';

test('winter and thunder sound different even though both cast the same turning page', () => {
  const keys = ['leaf', 'slapped'].flatMap((kind) => [0, 1].map((size) => arcaneNote(kind, size)?.[0]));
  expect(keys).toEqual(['arc-leaf', 'arc-charged', 'arc-slapped', 'arc-sheet']);
  for (const key of keys) expect(key && key in SFX_COMBAT).toBe(true);
  expect(arcaneNote('peakbolts', 1)).toEqual(arcaneNote('peakbolts', 0));
  expect(arcaneNote('idle', 0)).toBeUndefined();
});

test('the deck, book and sun each have a dedicated warning and descent, separate from the sky arena', () => {
  const records = new Set<string>();
  for (const form of ['F1', 'S03A', 'S07']) {
    const cues = ARCANE_MOVES[`${form}.Ultimate`];
    expect(cues).toHaveLength(2);
    expect(cues[0][0]).toBeLessThan(cues[1][0]);
    for (const [, [clip]] of cues) {
      expect(clip).toMatch(/^arc-/);
      expect(clip in SFX_COMBAT).toBe(true);
      records.add(clip);
    }
  }
  expect(records.size).toBe(6);
});
