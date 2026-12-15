// The horde commander's squads as the zombie and wave code sees them (ai/horde*.ts fills both): each squad's hold line,
// and the hooks a commander's wave is queued through (ai/ imports the command table, which reaches waves.ts).

import { HORDE } from '../data/ai.ts';

/** Squad slots: four per wave (two mains and a feint, or up to four mains on the final wave), over HORDE.waveSlots
 *  waves. */
export const PER_WAVE = 4;
export const SQUADS = HORDE.waveSlots * PER_WAVE;

/** Indexed by Z.sq (slot + 1): a zombie of the squad stands once its flow distance to the player's buildings is at
 *  most this; -1 (and index 0, no squad): it walks on. Not saved: rebuilt every step from the commander's state. */
export const HOLD = new Float32Array(SQUADS + 1).fill(-1);

/** Set by sim.ts to ai/horde-wave.ts: `plan` picks wave k's sides (null: fixed waves), `queue` queues zombie i of the
 *  wave, `seal` puts elites queued from index `from` into squads, `mains` the main sides best first. */
export const WAVE_HOOK: {
  prepare: (k: number) => void;
  plan: (k: number, final: boolean) => readonly number[] | null;
  queue: (i: number, total: number, type: number, spread: number, k: number) => void;
  seal: (from: number) => void;
  mains: () => readonly number[];
} = { prepare: () => {}, plan: () => null, queue: () => {}, seal: () => {}, mains: () => [] };
