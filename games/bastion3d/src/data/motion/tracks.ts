// Per-appearance idle and strike tracks. Each beat overrides the rest pose at a fraction of the loop.
import type { PoseKey } from '../../render/pose-kit.ts';
import { BUTCHER_ACT } from './butcher.ts';
import { CHAMPION_ACT } from './champion.ts';
import { MATRIARCH_ACT } from './matriarch.ts';
import { MOURNER_ACT } from './mourner.ts';
import { NIGHT_ACT } from './night.ts';
import { RAM_ACT } from './ram.ts';
import { SPORE_ACT } from './spore.ts';
import { SPRINTER_ACT } from './sprinter.ts';
import { WALKER_ACT } from './walker.ts';
export type Stance = Partial<Record<PoseKey, number>>;
export type Beat = readonly [phase: number, changes: Stance];
export interface Routine {
  seconds: number;
  rest: Stance;
  idle: readonly Beat[];
  attack: readonly Beat[];
}

export const Z_TRACKS: readonly Routine[] = [
  WALKER_ACT,
  MOURNER_ACT,
  SPRINTER_ACT,
  BUTCHER_ACT,
  SPORE_ACT,
  RAM_ACT,
  NIGHT_ACT,
  CHAMPION_ACT,
  MATRIARCH_ACT,
];
// Indices follow ZGEO rows. Both ranks of camp leader use the same gestures.
export const Z_TRACK_ID = [
  [0, 1, 8, 4, 5],
  [2, 6],
  [3, 8, 7],
] as const;
