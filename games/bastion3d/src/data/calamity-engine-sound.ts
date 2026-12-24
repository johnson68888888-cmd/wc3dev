// What the runaway god-body sounds like: charges by clip, blows by kind of omen, as in calamity-sound.ts.
import type { CalamitySound } from './calamity-cues.ts';
import { SPIKES } from './calamity-engine.ts';
import type { SoundRows } from './cast-sound.ts';

export const ENGINE_CHARGES: Readonly<Record<string, SoundRows<CalamitySound>>> = {
  Fury: [[0.04, 'whet']],
  Spikes: [[0.01, 'furl']],
  Ram: [[0.01, 'furl']],
  Overload: [[0.06, 'whet']],
  Beats: [
    [0.06, 'raise'],
    [0.7, 'delve'],
  ],
};
export const ENGINE_BLOWS: Readonly<Record<string, SoundRows<CalamitySound>>> = {
  stamp: [[0, 'palm']],
  jab: [
    [0, 'toll'],
    [0.05, 'whisk'],
  ],
  upheave: [[0, 'uprooted']],
  hammer: [[0, 'crash']],
  spikes: [
    [0, 'dart'],
    [SPIKES.flight, 'rap'],
    [SPIKES.flight + 0.07, 'toll'],
    [0.3, 'grasp'],
  ],
  noose: [
    [0, 'clutch'],
    [0.05, 'capsize'],
  ],
  dash: [[0, 'vanish']],
  dig: [[0, 'scrape']],
  blowoff: [
    [0, 'portcullis'],
    [0.1, 'gush'],
  ],
  homing: [
    [0, 'toll'],
    [0.05, 'shatter'],
  ],
  throb: [[0, 'knell']],
  lane: [
    [0, 'knell'],
    [0.08, 'furrow'],
  ],
  slug: [
    [0, 'crash'],
    [0.12, 'uprooted'],
  ],
  echo: [
    [0, 'firmament'],
    [0.3, 'capsize'],
  ],
  rearmed: [[0, 'toll']],
  uproar: [[0, 'howl']],
};
