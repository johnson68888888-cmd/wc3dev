// The calamities' sounds follow their blows: every sound is mixed and used, a charge fills the time up to its blow.

import { expect, it } from 'vitest';
import { SFX_CALAMITY } from '../assets/sfx/sfx-calamity.ts';
import { calamityClip } from './calamity.ts';
import { CRIMSON_NATURE } from './calamity-crimson.ts';
import { CALAMITY_CUES, type CalamitySound } from './calamity-cues.ts';
import { eclipseClip, FALLEN_NATURE } from './calamity-eclipse.ts';
import { CAGE, EMPEROR_NATURE, emperorClip, UPROOT } from './calamity-emperor.ts';
import { ENGINE_NATURE, engineClip } from './calamity-engine.ts';
import { BURROW, JAWS, matriarchClip } from './calamity-matriarch.ts';
import { CALAMITY_BLOWS, CALAMITY_CHARGES, calamitySoundDue } from './calamity-sound.ts';
import { GOD_NATURE } from './calamity-sun.ts';
import { PALE_NATURE, widowClip } from './calamity-widow.ts';

const length = (k: CalamitySound) => SFX_CALAMITY[`calamity:${k}`][0][1];

it('has one recording for each sound and uses every sound', () => {
  const all = Object.keys(CALAMITY_CUES);
  expect(Object.keys(SFX_CALAMITY).sort()).toEqual(all.map((k) => `calamity:${k}`).sort());
  const used = new Set<string>(['heave', 'portcullis']);
  for (const rows of [...Object.values(CALAMITY_BLOWS), ...Object.values(CALAMITY_CHARGES)])
    for (const [, k] of rows) used.add(k);
  expect(all.filter((k) => !used.has(k))).toEqual([]);
});
it('builds up to the blow and no further', () => {
  // the blow he strikes himself hits nobody else
  const bursts = 0.88;
  const clipOf = (clip: string) => {
    if (clip in EMPEROR_NATURE.moves) return emperorClip(clip);
    if (clip in PALE_NATURE.moves) return widowClip(clip);
    if (clip in CRIMSON_NATURE.moves) return calamityClip('V13', clip);
    if (clip in ENGINE_NATURE.moves) return engineClip(clip);
    if (clip in GOD_NATURE.moves) return calamityClip('N02', clip);
    return clip === 'Shroud' || clip in FALLEN_NATURE.moves ? eclipseClip(clip) : matriarchClip(clip);
  };
  for (const [clip, rows] of Object.entries(CALAMITY_CHARGES))
    for (const [i, [at, k]] of rows.entries())
      expect(Math.abs(at + length(k) - (clipOf(clip).hits?.[i] ?? bursts)), clip).toBeLessThan(0.06);
  expect(Math.abs(length('sunder') - JAWS.bite)).toBeLessThan(0.05);
  expect(Math.abs(length('sprout') - CAGE.shuts)).toBeLessThan(0.05);
  expect(Math.abs(length('wrench') - UPROOT.heave)).toBeLessThan(0.05);
  const under = matriarchClip('Dive').seconds - BURROW.lock + BURROW.under + (matriarchClip('Breach').hits?.[0] ?? 0);
  expect(Math.abs(length('ridge') - under)).toBeLessThan(0.15);
});
it('plays each part of the great bite once however the frames fall', () => {
  for (const dt of [1 / 144, 1 / 60, 1 / 20]) {
    const heard: string[] = [];
    for (let t = 0; t < 6; t += dt) {
      const k = calamitySoundDue(CALAMITY_BLOWS.jaws, t, t + dt);
      if (k) heard.push(k);
    }
    expect(heard).toEqual(CALAMITY_BLOWS.jaws.map(([, k]) => k));
  }
});
