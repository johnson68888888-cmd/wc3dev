// Replay keyboard: Space play / pause, Left / Right seek ∓10 s, digits pick the nth REPLAY speed.
import { REPLAY } from '../data/view.ts';
import { SIM_HZ } from '../sim/sim.ts';

const SEEK_SECONDS = 10;

export type ReplayKey = { kind: 'speed' | 'seek'; v: number };

/**
 * What `code` does to a replay bar: a speed to set (0 pauses; `resume` is the speed after a pause) or a step to seek
 * to.
 */
export function replayKey(
  code: string,
  bar: { step: number; steps: number; speed: number },
  resume = 1,
): ReplayKey | null {
  if (code === 'Space') return { kind: 'speed', v: bar.speed === 0 ? resume : 0 };
  if (code === 'ArrowLeft' || code === 'ArrowRight') {
    const to = bar.step + (code === 'ArrowLeft' ? -1 : 1) * SEEK_SECONDS * SIM_HZ;
    return { kind: 'seek', v: Math.min(bar.steps, Math.max(0, to)) };
  }
  const n = /^Digit(\d)$/.exec(code);
  const s = n ? REPLAY.speeds[Number(n[1]) - 1] : undefined;
  return s === undefined ? null : { kind: 'speed', v: s };
}
