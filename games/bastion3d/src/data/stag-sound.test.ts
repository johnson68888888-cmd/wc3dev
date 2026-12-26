// The stag's warning and strike in the model lab must match the live attack at any frame rate.
import { expect, test } from 'vitest';
import { STAG_END, STAG_STRIKE } from './stag-beat.ts';
import { STAG_BLOW, STAG_PULL, stagBeat } from './stag-sound.ts';

test.each([20, 60, 144])('stag contacts at %d Hz tolerate pauses and skip history', (hz) => {
  for (const [i, hit] of STAG_STRIKE.entries()) {
    const heard: string[] = [];
    const dt = 1 / hz;
    for (let t = 0; t < STAG_END[i]; t += dt) {
      const cue = stagBeat(i, t, dt);
      if (cue) heard.push(cue[0]);
    }
    expect(heard).toEqual([STAG_PULL[i], STAG_BLOW[i]]);
    expect(stagBeat(i, hit, 0)).toBeUndefined();
    expect(stagBeat(i, hit + 0.3, dt)).toBeUndefined();
    expect(stagBeat(i, -dt, dt)).toBeUndefined();
    expect(stagBeat(i, hit, dt)?.[0]).toBe(STAG_BLOW[i]);
  }
});
