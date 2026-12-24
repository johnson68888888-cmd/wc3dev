// The calamities by their mark: how each comes into the fight.
import type { CalamityId } from '../data/calamity.ts';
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
