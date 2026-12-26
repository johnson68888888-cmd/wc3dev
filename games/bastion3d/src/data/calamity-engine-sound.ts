// What the runaway god-body sounds like: charges by clip, blows by kind of omen, as in calamity-sound.ts.
import type { CalamitySound } from './calamity-cues.ts';
import { SPIKES } from './calamity-engine.ts';
import type { SoundRows } from './cast-sound.ts';

export const ENGINE_CHARGES: Readonly<Record<string, SoundRows<CalamitySound>>> = {
  Fury: [[0.04, 'prime']],
  Spikes: [[0.01, 'ratchet']],
  Ram: [[0.01, 'exhaust']],
  Overload: [[0.06, 'boiler']],
  Beats: [
    [0.06, 'brace'],
    [0.7, 'prise'],
  ],
};
export const ENGINE_BLOWS: Readonly<Record<string, SoundRows<CalamitySound>>> = {
  stamp: [[0, 'palm']],
  jab: [[0, 'piston']],
  upheave: [[0, 'ripclaw']],
  hammer: [[0, 'twin']],
  spikes: [
    [0, 'spikes'],
    [SPIKES.flight, 'rivet'],
    [0.3, 'grasp'],
  ],
  noose: [
    [0, 'cinch'],
    [0.06, 'uprooted'],
  ],
  dash: [[0, 'sprint']],
  dig: [[0, 'skid']],
  blowoff: [[0, 'shed']],
  homing: [[0, 'reseat']],
  // All three are separate contacts. The projectile has already left by the time the shock travels back.
  throb: [[0, 'heart']],
  lane: [[0, 'quakebeat']],
  slug: [[0, 'discharge']],
  echo: [[0, 'recoil']],
  rearmed: [[0, 'rivet']],
  uproar: [[0, 'howl']],
};
