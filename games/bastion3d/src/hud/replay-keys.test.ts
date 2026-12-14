// replayKey: Space toggles, seek clamps at both ends, digits map to REPLAY.speeds, unknown keys do nothing.
import { describe, expect, it } from 'vitest';
import { REPLAY } from '../data/view.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { replayKey } from './replay-keys.ts';

const bar = (o: Partial<{ step: number; steps: number; speed: number }> = {}) => ({
  step: 5000,
  steps: 10000,
  speed: 1,
  ...o,
});

describe('replayKey', () => {
  it('Space pauses a playing replay and resumes a paused one', () => {
    expect(replayKey('Space', bar())).toEqual({ kind: 'speed', v: 0 });
    expect(replayKey('Space', bar({ speed: 0 }), 4)).toEqual({ kind: 'speed', v: 4 });
    expect(replayKey('Space', bar({ speed: 0 }))).toEqual({ kind: 'speed', v: 1 });
  });
  it('arrows seek 10 s and clamp to 0..steps', () => {
    expect(replayKey('ArrowRight', bar())).toEqual({ kind: 'seek', v: 5000 + 10 * SIM_HZ });
    expect(replayKey('ArrowLeft', bar())).toEqual({ kind: 'seek', v: 5000 - 10 * SIM_HZ });
    expect(replayKey('ArrowLeft', bar({ step: 3 }))).toEqual({ kind: 'seek', v: 0 });
    expect(replayKey('ArrowRight', bar({ step: 9999 }))).toEqual({ kind: 'seek', v: 10000 });
  });
  it('digit n picks the nth speed', () => {
    REPLAY.speeds.forEach((s, i) => {
      expect(replayKey(`Digit${i + 1}`, bar())).toEqual({ kind: 'speed', v: s });
    });
    expect(replayKey(`Digit${REPLAY.speeds.length + 1}`, bar())).toBeNull();
    expect(replayKey('Digit0', bar())).toBeNull();
  });
  it('unknown keys give null', () => {
    expect(replayKey('KeyA', bar())).toBeNull();
    expect(replayKey('ArrowUp', bar())).toBeNull();
  });
});
