// Slice times in seconds for sfx-landscape.mp3. 13 independently played recordings.
import type { SfxAtlas } from '@wc3dev/sfx';

export const SFX_LANDSCAPE = {
  'air-night': [[0.096, 22.48]],
  'air-day': [[22.768, 25.17]],
  'air-rain': [[48.13, 22.6]],
  'air-snow': [[70.922, 18.3]],
  'air-town': [[89.414, 15.6]],
  'air-horde': [[105.206, 25.023083]],
  'air-fire': [[130.421083, 8.45]],
  'air-water': [[139.063083, 23.98]],
  'air-pool': [[163.235083, 6.830542]],
  'air-wood': [[170.257625, 22.35]],
  'air-watch': [[192.799625, 22.518854]],
  'air-siege': [[215.510479, 24.188792]],
  'air-wind': [[239.891271, 22.057146]],
} as const satisfies SfxAtlas;
