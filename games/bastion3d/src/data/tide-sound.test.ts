// The court's sounds follow its clips: a charge fills the time up to its release, and every sound is used and mixed.
import type { Cue } from '@wc3dev/sfx';
import { expect, it } from 'vitest';
import { SFX_CASTS } from '../assets/sfx/sfx-casts.ts';
import type { CourtId } from './court-wild.ts';
import { courtClip, TIDE } from './tide.ts';
import { COURT_CUES, COURT_SOUND, COURT_SOUNDS, courtContact, courtSoundDue } from './tide-sound.ts';

const casts = Object.entries(COURT_SOUND).flatMap(([id, clips]) =>
  Object.entries(clips).map(([clip, rows]) => ({ id: id as CourtId, clip, rows })),
);
const length = (k: (typeof COURT_SOUNDS)[number]) => SFX_CASTS[`court:${k}`][0][1];

it('has one recording for each sound, and uses every sound', () => {
  const made = Object.keys(SFX_CASTS).filter((k) => k.startsWith('court:'));
  expect(made).toEqual(COURT_SOUNDS.map((k) => `court:${k}`));
  const used = new Set(casts.flatMap((c) => c.rows.map(([, k]) => k)));
  expect(COURT_SOUNDS.filter((k) => !used.has(k))).toEqual(['mine', 'jet', 'spill', 'dent', 'drag']);
});

it('the jet waits for a splash and the veil waits until it spills, never on the eddy rings', () => {
  expect(courtContact('QE', 'burst', 1.6)).toBe('jet');
  expect(courtContact('QE', 'ring', TIDE.veil.r)).toBe('spill');
  expect(courtContact('QE', 'ring', TIDE.eddy.r)).toBe('drag');
  expect(courtContact('QE', 'block', 200)).toBe('dent');
  expect(courtContact('QE', 'ring', TIDE.mines.r)).toBeUndefined();
  expect(courtContact('QE', 'hit', TIDE.veil.r)).toBeUndefined();
  expect(courtContact('JA', 'boom', TIDE.mines.r)).toBe('mine');
  expect(courtContact('QE', 'boom', 2)).toBe('mine');
  expect(courtContact('PB', 'burst', 0.8)).toBeUndefined();
});

it('builds without a gap until the blow that cuts it off', () => {
  for (const { rows } of casts)
    rows.forEach(([at, k], i) => {
      const cue: Cue = COURT_CUES[k];
      if (!cue.solo || cue.duck) return;
      expect(at, k).toBeGreaterThan(0);
      expect(at + length(k), k).toBeGreaterThan(rows[i + 1][0] - 0.03);
      expect(at + length(k), k).toBeLessThan(rows[i + 1][0] + 0.2);
    });
});

it('plays every sound of a clip once however the frames fall', () => {
  for (const { id, clip, rows } of casts)
    for (const dt of [1 / 144, 1 / 60, 1 / 20]) {
      const heard: string[] = [];
      for (let t = 0; t < courtClip(id, clip).seconds; t += dt) {
        const k = courtSoundDue(id, clip, t, t + dt);
        if (k) heard.push(k);
      }
      expect(heard, `${id} ${clip}`).toEqual(rows.map(([, k]) => k));
    }
});
