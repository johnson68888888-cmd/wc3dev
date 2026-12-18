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
  {
    seconds: 3.6,
    rest: { lean: 0.31, armLz: 0.17, armRz: -0.23, headX: -0.19, elbowR: -0.43, elbowL: -0.53 },
    idle: [
      [0.23, { lean: 0.37, headY: 0.13 }],
      [0.55, { lean: 0.25, headX: -0.26 }],
      [0.78, { roll: 0.08, headY: -0.22 }],
    ],
    attack: [
      [0.2, { lean: 0.42, headX: 0.15, elbowR: -1.1, elbowL: -1.1 }],
      [0.43, { lean: -0.18, headX: -0.5, armRz: -0.65, armLz: 0.65 }],
      [0.55, { lean: 0.68, headX: -0.46, armR: 0.42, armL: 0.47, hipY: -0.14 }],
      [0.63, { lean: 0.72, headX: -0.17, hipY: -0.13 }],
      [0.83, { lean: 0.38, headY: -0.08 }],
    ],
  },
];
// Indices follow ZGEO rows. Both ranks of camp leader use the same gestures.
export const Z_TRACK_ID = [
  [0, 1, 8, 4, 5, 9, 0],
  [2, 6],
  [3, 8, 7, 3],
] as const;
