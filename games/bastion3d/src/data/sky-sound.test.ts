// The forge's sounds follow its blows: a charge fills the time up to its release, and every sound is mixed and used.
import type { Cue } from '@wc3dev/sfx';
import { expect, it } from 'vitest';
import { SFX_SKY } from '../assets/sfx/sfx-sky.ts';
import {
  HELD,
  SKY_CUES,
  SKY_MOVES,
  SKY_NOTES,
  SKY_SOUNDS,
  type SkySound,
  skyNoteSound,
  skySoundDue,
} from './sky-sound.ts';
import { isUnit, unitClip } from './sky-units.ts';
import { isTower, TOWER } from './sky-war.ts';

const moves = Object.entries(SKY_MOVES).flatMap(([id, clips]) =>
  Object.entries(clips).map(([clip, rows]) => ({ id, clip, rows })),
);
const length = (k: SkySound) => SFX_SKY[`sky:${k}`][0][1];
const beats = (id: string, clip: string): readonly number[] => {
  if (isUnit(id)) return unitClip(id, clip).hits ?? [];
  return isTower(id) ? TOWER[id].fire : [];
};

it('has one recording for each sound, and uses every sound', () => {
  expect(Object.keys(SFX_SKY).sort()).toEqual(SKY_SOUNDS.map((k) => `sky:${k}`).sort());
  const used = new Set<string>([
    ...moves.flatMap((m) => m.rows.map(([, k]) => k)),
    ...Object.values(SKY_NOTES).flatMap((rows) => rows.map(([, k]) => k)),
  ]);
  expect(SKY_SOUNDS.filter((k) => !used.has(k))).toEqual([]);
});

it('builds without a gap until the blow', () => {
  const charges = moves.flatMap(({ id, clip, rows }) =>
    rows.flatMap(([at, k]) => {
      const cue: Cue = SKY_CUES[k];
      return cue.duck ? [] : [{ name: `${id} ${clip} ${k}`, end: at + length(k), beats: beats(id, clip) }];
    }),
  );
  expect(charges.length).toBeGreaterThan(10);
  for (const c of charges)
    expect(
      c.beats.some((b) => c.end > b - 0.04 && c.end < b + 0.2),
      `${c.name} ends ${c.end}, beats ${c.beats}`,
    ).toBe(true);
  for (const [k, lasts] of Object.entries(HELD)) expect(Math.abs(length(k as SkySound) - lasts), k).toBeLessThan(0.1);
});

it('starts a charge once however the frames fall', () => {
  for (const { id, clip, rows } of moves)
    for (const dt of [1 / 144, 1 / 60, 1 / 20]) {
      const heard: string[] = [];
      for (let t = 0; t < 6; t += dt) {
        const k = skySoundDue(id, clip, t, t + dt);
        if (k) heard.push(k);
      }
      expect(heard, `${id} ${clip}`).toEqual(rows.map(([, k]) => k));
    }
});

it('tells a rocket from a gun and a small burst from the great missile', () => {
  expect([0.45, 0.7, 1, 1.3, 2.6].map((s) => skyNoteSound('muzzle', s))).toEqual([
    'rocket',
    'rocket',
    'shot',
    'shot',
    '',
  ]);
  expect([1.7, 2.4, 6.4].map((s) => skyNoteSound('boom', s))).toEqual(['blast', 'blast', 'siege']);
  expect([0.45, 1, 1.6].map((s) => skyNoteSound('fork', s))).toEqual(['', 'bolt', '']);
  expect(skyNoteSound('night', 15)).toBe('');
});
