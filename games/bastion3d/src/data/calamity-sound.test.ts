// The calamities' sounds follow their blows: every sound is mixed and used, a charge fills the time up to its blow.
import { expect, it } from 'vitest';
import { SFX_CALAMITY } from '../assets/sfx/sfx-calamity.ts';
import { CAGE, EMPEROR_NATURE, emperorClip, UPROOT } from './calamity-emperor.ts';
import { BURROW, JAWS, matriarchClip } from './calamity-matriarch.ts';
import {
  CALAMITY_BLOWS,
  CALAMITY_CHARGES,
  CALAMITY_CUES,
  type CalamitySound,
  calamitySoundDue,
} from './calamity-sound.ts';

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
  for (const [clip, rows] of Object.entries(CALAMITY_CHARGES)) {
    const [hit] = (clip in EMPEROR_NATURE.moves ? emperorClip(clip) : matriarchClip(clip)).hits ?? [];
    for (const [at, k] of rows) expect(Math.abs(at + length(k) - hit), clip).toBeLessThan(0.06);
  }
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
