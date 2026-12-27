// The worker owns all step and command decisions after the initial catch-up handshake.
// Serialization requests share the ordered port with orders, so a save never races a click.

import type { Lang, Recorded } from '@wc3dev/core';
import type { MapSpec } from '../data/map.ts';
import type { ReplayFile } from '../save/replay-play.ts';
import type { Save } from '../save/save.ts';
import type { Cmd } from '../sim/commands.ts';
import type { Checkpoint } from './checkpoint.ts';
import type { BattleFrame } from './frame.ts';

export type Turn = { type: 'turn'; commands: Cmd[]; step: boolean; checkpoint?: boolean; reuse?: ArrayBuffer };
type Prepare = { type: 'prepare'; map: MapSpec };
type Start = { type: 'start'; save: Checkpoint; god: boolean; lang: Lang };
export type BattleRequest = Prepare | Start | Turn | { type: 'save' | 'replay'; id: number };
export interface Picture {
  type: 'picture';
  frame: BattleFrame;
  errors: { index: number; reason: string }[];
  log: Recorded<Cmd>[];
  step: boolean;
}
export type Accepted = { type: 'ready'; step: number; logged: number; hash: string };
export type CheckpointHeader = { type: 'checkpoint-header'; step: number; logged: number };
export type RecoveryPoint = { type: 'checkpoint'; save: Checkpoint; god: boolean; logged: number };
export type BattleReply =
  | { type: 'prepared' }
  | Accepted
  | CheckpointHeader
  | RecoveryPoint
  | Picture
  | { type: 'save'; id: number; save: Save }
  | { type: 'replay'; id: number; file: ReplayFile };
