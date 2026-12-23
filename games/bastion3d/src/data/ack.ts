// Unit acknowledgement voices (pitch / timbre per soldier kind), played on select and on order.
import type { AckVoice } from '@wc3dev/sfx';
import type { UnitKey } from './units.ts';

export const ACK = {
  'woodland-pikeman': { hz: 235, glide: 0.92, blips: 2, len: 0.12, wave: 'triangle', cut: 1600 },
  'net-hunter': { hz: 385, glide: 1.1, blips: 2, len: 0.1, wave: 'sine', cut: 2100 },
  'ivory-priestess': { hz: 510, glide: 1.24, blips: 2, len: 0.12, wave: 'sine', cut: 2200 },
  mortar: { hz: 260, glide: 0.85, blips: 2, len: 0.12, wave: 'triangle', cut: 1400 },
  'dwarf-mortar': { hz: 260, glide: 0.85, blips: 2, len: 0.12, wave: 'triangle', cut: 1400 },
  priest: { hz: 480, glide: 1.24, blips: 2, len: 0.11, wave: 'sine', cut: 2100 },
  ranger: { hz: 520, glide: 1.15, blips: 2, len: 0.09, wave: 'triangle', cut: 2400 },
  sniper: { hz: 330, glide: 0.9, blips: 2, len: 0.12, wave: 'sine', cut: 1800 },
  'dwarf-gunner': { hz: 330, glide: 0.9, blips: 2, len: 0.12, wave: 'sine', cut: 1800 },
  hero: { hz: 260, glide: 1.2, blips: 3, len: 0.1, wave: 'sawtooth', cut: 1400 },
  iron: { hz: 140, glide: 0.8, blips: 2, len: 0.14, wave: 'square', cut: 900 },
  blademaster: { hz: 310, glide: 1.35, blips: 3, len: 0.08, wave: 'sawtooth', cut: 1900 },
  lichking: { hz: 118, glide: 0.72, blips: 3, len: 0.14, wave: 'sawtooth', cut: 820 },
  'crown-stag': { hz: 146, glide: 0.64, blips: 2, len: 0.22, wave: 'triangle', cut: 710 },
  'tomb-oak': { hz: 82, glide: 0.61, blips: 2, len: 0.15, wave: 'square', cut: 440 },
  'abyss-empress': { hz: 205, glide: 0.7, blips: 3, len: 0.2, wave: 'sine', cut: 1500 },
  'drowned-guard': { hz: 92, glide: 0.6, blips: 2, len: 0.17, wave: 'square', cut: 480 },
  'tide-priest': { hz: 440, glide: 0.82, blips: 2, len: 0.15, wave: 'sine', cut: 1700 },
  'ray-hunter': { hz: 290, glide: 1.2, blips: 2, len: 0.1, wave: 'triangle', cut: 1500 },
  'reef-pincer': { hz: 125, glide: 1.4, blips: 3, len: 0.06, wave: 'square', cut: 900 },
  'scarlet-veil': { hz: 560, glide: 0.6, blips: 3, len: 0.14, wave: 'sine', cut: 1900 },
  caldera: { hz: 80, glide: 0.57, blips: 2, len: 0.18, wave: 'sawtooth', cut: 420 },
  colossus: { hz: 110, glide: 0.65, blips: 2, len: 0.14, wave: 'square', cut: 540 },
  ghoul: { hz: 220, glide: 0.65, blips: 2, len: 0.07, wave: 'sawtooth', cut: 1200 },
  guardsman: { hz: 180, glide: 0.85, blips: 2, len: 0.12, wave: 'square', cut: 1100 },
  'hammer-guard': { hz: 180, glide: 0.85, blips: 2, len: 0.12, wave: 'square', cut: 1100 },
  firebearer: { hz: 410, glide: 1.25, blips: 3, len: 0.08, wave: 'sawtooth', cut: 2000 },
} as const satisfies Record<UnitKey, AckVoice>;
