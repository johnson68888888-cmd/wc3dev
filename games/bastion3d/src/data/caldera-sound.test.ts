// The lord's sounds follow his beats: a charge fills the time up to its release, and every clip is played once.
import { expect, it } from 'vitest';
import { SFX_CASTS } from '../assets/sfx/sfx-casts.ts';
import { CAST_TIME, type Spell } from './caldera.ts';
import { jolt } from './caldera-beat.ts';
import { LORD_CLIPS, LORD_CUES, LORD_SOUND, soundDue } from './caldera-sound.ts';

const spells = Object.keys(LORD_SOUND) as Spell[];

it('has one recording for each clip, and plays each clip in some cast', () => {
  expect(Object.keys(SFX_CASTS).filter((k) => k.startsWith('lord:'))).toEqual(LORD_CLIPS.map((k) => `lord:${k}`));
  expect(spells.flatMap((s) => LORD_SOUND[s].map(([, clip]) => clip)).sort()).toEqual([...LORD_CLIPS].sort());
});

it('builds without a gap until the clip that cuts it off', () => {
  for (const s of spells)
    LORD_SOUND[s].forEach(([at, clip], i) => {
      if (LORD_CUES[clip].vol !== LORD_CUES.heave.vol) return;
      const end = at + SFX_CASTS[`lord:${clip}`][0][1];
      const next = LORD_SOUND[s][i + 1][0];
      expect(end, clip).toBeGreaterThan(next - 0.03);
      expect(end, clip).toBeLessThan(next + 0.2);
    });
});

it('is heard in the frame the camera feels the blow', () => {
  for (const s of spells)
    for (const [at, clip] of LORD_SOUND[s]) {
      if (LORD_CUES[clip].vol === LORD_CUES.heave.vol) continue;
      expect(jolt(s, at - 0.01, at + 0.01), clip).toBeGreaterThan(0);
    }
});

it('plays every clip once however the frames fall, and none when he comes into view late', () => {
  for (const s of spells)
    for (const dt of [1 / 144, 1 / 60, 1 / 20]) {
      const heard: string[] = [];
      for (let t = 0; t < CAST_TIME[s]; t += dt) {
        const clip = soundDue(s, t, t + dt);
        if (clip) heard.push(clip);
      }
      expect(heard).toEqual(LORD_SOUND[s].map(([, clip]) => clip));
    }
  expect(soundDue('Fissure', 0, 1.2)).toBeUndefined();
});
