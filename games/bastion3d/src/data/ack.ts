// Unit acknowledgement voices (pitch / timbre per soldier kind), played on select and on order.
import type { AckVoice } from '@wc3dev/sfx';
import type { UnitKey } from './units.ts';

export const ACK = {
  ranger: { hz: 520, glide: 1.15, blips: 2, len: 0.09, wave: 'triangle', cut: 2400 },
  sniper: { hz: 330, glide: 0.9, blips: 2, len: 0.12, wave: 'sine', cut: 1800 },
  hero: { hz: 260, glide: 1.2, blips: 3, len: 0.1, wave: 'sawtooth', cut: 1400 },
  iron: { hz: 140, glide: 0.8, blips: 2, len: 0.14, wave: 'square', cut: 900 },
  blademaster: { hz: 310, glide: 1.35, blips: 3, len: 0.08, wave: 'sawtooth', cut: 1900 },
  guardsman: { hz: 180, glide: 0.85, blips: 2, len: 0.12, wave: 'square', cut: 1100 },
  firebearer: { hz: 410, glide: 1.25, blips: 3, len: 0.08, wave: 'sawtooth', cut: 2000 },
} as const satisfies Record<UnitKey, AckVoice>;
