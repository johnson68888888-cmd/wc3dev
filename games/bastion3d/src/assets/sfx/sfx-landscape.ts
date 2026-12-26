// Slice times in seconds for sfx-landscape.mp3. 9 independently played recordings.
import type { SfxAtlas } from '@wc3dev/sfx';

export const SFX_LANDSCAPE = {
  'air-night': [[0.096, 22.48]],
  'air-day': [[22.768, 22.25]],
  'air-rain': [[45.21, 22.6]],
  'air-snow': [[68.002, 18.3]],
  'air-town': [[86.494, 15.6]],
  'air-horde': [[102.286, 25.023083]],
  'air-fire': [[127.501083, 8.45]],
  'air-water': [[136.143083, 4.78]],
  'air-pool': [[141.115083, 6.830542]],
} as const satisfies SfxAtlas;
