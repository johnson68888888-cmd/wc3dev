// The calamities by their mark: life, body and moves of every form.
import type { CalamityId, Nature } from './calamity.ts';
import { CRIMSON_NATURE } from './calamity-crimson.ts';
import { FALLEN_NATURE } from './calamity-eclipse.ts';
import { EMPEROR_NATURE } from './calamity-emperor.ts';
import { ENGINE_NATURE } from './calamity-engine.ts';
import { MATRIARCH_NATURE } from './calamity-matriarch.ts';
import { GOD_NATURE } from './calamity-sun.ts';
import { PALE_NATURE } from './calamity-widow.ts';

export const NATURES: Readonly<Record<CalamityId, Nature>> = {
  M33: MATRIARCH_NATURE,
  K24: EMPEROR_NATURE,
  N01: FALLEN_NATURE,
  N02: GOD_NATURE,
  V12: PALE_NATURE,
  V13: CRIMSON_NATURE,
  R01: ENGINE_NATURE,
};
