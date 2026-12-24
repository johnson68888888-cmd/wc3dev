// The calamities by their mark: how each comes into the fight.
import type { CalamityId, Nature } from '../data/calamity.ts';
import { CRIMSON_NATURE } from '../data/calamity-crimson.ts';
import { FALLEN_NATURE } from '../data/calamity-eclipse.ts';
import { EMPEROR_NATURE } from '../data/calamity-emperor.ts';
import { ENGINE_NATURE } from '../data/calamity-engine.ts';
import { MATRIARCH_NATURE } from '../data/calamity-matriarch.ts';
import { GOD_NATURE } from '../data/calamity-sun.ts';
import { PALE_NATURE } from '../data/calamity-widow.ts';
import type { Calamity } from './calamity.ts';
import { EclipsedGod, FallenEmperor } from './eclipse.ts';
import { BoneEmperor } from './emperor.ts';
import { EngineGod } from './engine.ts';
import { Matriarch } from './matriarch.ts';
import { CrimsonWidow, PaleWidow } from './widow.ts';

export const ROSTER: Readonly<Record<CalamityId, new (x: number, z: number, yaw: number) => Calamity>> = {
  M33: Matriarch,
  K24: BoneEmperor,
  N01: FallenEmperor,
  N02: EclipsedGod,
  V12: PaleWidow,
  V13: CrimsonWidow,
  R01: EngineGod,
};
export const NATURES: Readonly<Record<CalamityId, Nature>> = {
  M33: MATRIARCH_NATURE,
  K24: EMPEROR_NATURE,
  N01: FALLEN_NATURE,
  N02: GOD_NATURE,
  V12: PALE_NATURE,
  V13: CRIMSON_NATURE,
  R01: ENGINE_NATURE,
};
