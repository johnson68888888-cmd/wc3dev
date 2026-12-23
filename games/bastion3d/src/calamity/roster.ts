// The calamities by their mark: how each comes into the fight.
import type { CalamityId } from '../data/calamity.ts';
import type { Calamity } from './calamity.ts';
import { BoneEmperor } from './emperor.ts';
import { Matriarch } from './matriarch.ts';

export const ROSTER: Readonly<Record<CalamityId, new (x: number, z: number, yaw: number) => Calamity>> = {
  M33: Matriarch,
  K24: BoneEmperor,
};
