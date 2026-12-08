// Vitest: world sound triggers hand Snd.at one module-level callback (no closure per event) and play the right sound.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EVENT_PICK } from './data/event-fx.ts';

// camera.ts pulls in the renderer (needs a DOM): the sounds only read where it looks
vi.mock('./camera.ts', () => ({ CAM: { tx: 0, tz: 0, yaw: 0 } }));

import { Snd } from './sound.ts';
import { groanAt, stepAt, twangAt } from './sound-at.ts';

type Play = () => void;
const N = 1000;

function capture(fire: (i: number) => void): Play[] {
  const plays: Play[] = [];
  vi.spyOn(Snd, 'at').mockImplementation((_spot, play) => {
    plays.push(play);
    play();
  });
  for (let i = 0; i < N; i++) fire(i);
  return plays;
}

afterEach(() => vi.restoreAllMocks());

describe('sound-at triggers', () => {
  it('zombie groan: same callback every call, plays groan', () => {
    const groan = vi.spyOn(Snd, 'groan').mockImplementation(() => {});
    const plays = capture((i) => groanAt(i, 2));
    expect(plays).toHaveLength(N);
    expect(plays[0]).toBe(plays[N - 1]);
    expect(groan).toHaveBeenCalledTimes(N);
  });

  it('projectile twang: same callback, volume by bolt scale', () => {
    const twang = vi.spyOn(Snd, 'twang').mockImplementation(() => {});
    const big = EVENT_PICK.twang.bigScale + 1;
    const small = EVENT_PICK.twang.bigScale - 1;
    const plays = capture((i) => twangAt(0, 0, i % 2 ? big : small));
    expect(plays[0]).toBe(plays[N - 1]);
    expect(twang).toHaveBeenCalledTimes(N);
    expect(twang.mock.calls[0]).toEqual([EVENT_PICK.twang.small]);
    expect(twang.mock.calls[N - 1]).toEqual([EVENT_PICK.twang.big]);
  });

  it('footstep: same callback, surface and volume of each call', () => {
    const step = vi.spyOn(Snd, 'step').mockImplementation(() => {});
    const plays = capture((i) => stepAt(0, 0, i % 2 ? 'stone' : 'snow', i / N));
    expect(plays[0]).toBe(plays[N - 1]);
    expect(step).toHaveBeenCalledTimes(N);
    expect(step.mock.calls[0]).toEqual(['snow', 0]);
    expect(step.mock.calls[N - 1]).toEqual(['stone', (N - 1) / N]);
  });
});
