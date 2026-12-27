// Vitest: world sound triggers hand Snd.at one module-level callback (no closure per event) and play the right sound.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EVENT_PICK } from '../data/event-fx.ts';
import { delayFor, SOUND_DELAY } from '../data/sound-delay.ts';
import { SOUND_SPATIAL } from '../data/view.ts';

// camera.ts pulls in the renderer (needs a DOM): the sounds only read where it looks
vi.mock('../render/camera.ts', () => ({ CAM: { tx: 0, tz: 0, yaw: 0 } }));

import { G } from '../sim/game-state.ts';
import { Snd } from './sound.ts';
import {
  bellAt,
  boomAt,
  buildAt,
  castAt,
  coinAt,
  crackAt,
  crashAt,
  frostAt,
  groanAt,
  groupLightning,
  healAt,
  hitAt,
  lootAt,
  ruptureAt,
  slamAt,
  slashAt,
  stale,
  stepAt,
  thumpAt,
  twangAt,
  zapAt,
} from './sound-at.ts';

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

beforeEach(() => {
  Snd.on = true;
});
afterEach(() => {
  Snd.on = false;
  vi.restoreAllMocks();
});

it('does not schedule inaudible world sounds', () => {
  vi.useFakeTimers();
  try {
    const at = vi.spyOn(Snd, 'at').mockImplementation(() => {});
    Snd.on = false;
    zapAt(0, 0);
    zapAt(SOUND_DELAY.minDist * 2, 0);
    Snd.on = true;
    zapAt(SOUND_SPATIAL.range - 0.001, 0);
    expect(at).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  } finally {
    vi.useRealTimers();
  }
});

describe('sound-at triggers', () => {
  it('zombie groan: same callback every call, plays groan', () => {
    const groan = vi.spyOn(Snd, 'groan').mockImplementation(() => {});
    const plays = capture((i) => groanAt(i % SOUND_DELAY.minDist, 2));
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

describe('sound-at triggers: thump, crash, slam, range', () => {
  it('thump: same callback, volume of each call', () => {
    const thump = vi.spyOn(Snd, 'thump').mockImplementation(() => {});
    const plays = capture((i) => thumpAt(0, 0, i / N));
    expect(plays[0]).toBe(plays[N - 1]);
    expect(thump).toHaveBeenCalledTimes(N);
    expect(thump.mock.calls[0]).toEqual([0]);
    expect(thump.mock.calls[N - 1]).toEqual([(N - 1) / N]);
  });

  it('keeps the sharp transient and bell separate from ordinary impacts', () => {
    const shot = vi.spyOn(Snd, 'crack').mockImplementation(() => {});
    const slam = vi.spyOn(Snd, 'slam').mockImplementation(() => {});
    const shots = capture(() => crackAt(0, 0));
    const bells = capture(() => bellAt(0, 0));
    expect(shots[0]).toBe(shots[N - 1]);
    expect(bells[0]).toBe(bells[N - 1]);
    expect(shot).toHaveBeenCalledTimes(N);
    expect(slam).toHaveBeenCalledWith(true);
  });
  it('crash and slam: one callback each, right Snd function', () => {
    const crash = vi.spyOn(Snd, 'crash').mockImplementation(() => {});
    const slam = vi.spyOn(Snd, 'slam').mockImplementation(() => {});
    const crashes = capture(() => crashAt(0, 0));
    const slams = capture(() => slamAt(0, 0));
    expect(crashes[0]).toBe(crashes[N - 1]);
    expect(slams[0]).toBe(slams[N - 1]);
    expect(crashes[0]).not.toBe(slams[0]);
    expect(crash).toHaveBeenCalledTimes(N);
    expect(slam).toHaveBeenCalledTimes(N);
  });

  it('out of range: no Snd.at call for any trigger', () => {
    const at = vi.spyOn(Snd, 'at').mockImplementation(() => {});
    const far = SOUND_SPATIAL.range;
    groanAt(far, 0);
    twangAt(0, far, 1);
    stepAt(far, far, 'dirt', 1);
    thumpAt(-far, 0, 1);
    crashAt(0, -far);
    slamAt(far * 2, 0);
    expect(at).not.toHaveBeenCalled();
    groanAt(SOUND_DELAY.minDist - 1, 0);
    expect(at).toHaveBeenCalledTimes(1);
  });
});

describe('sound-at semantic triggers', () => {
  it('combat, magic and loot spatial triggers reuse module-level callbacks without closures', () => {
    const spies = [
      [vi.spyOn(Snd, 'slash').mockImplementation(() => {}), () => slashAt(0, 0, 0.8), [0.8]],
      [vi.spyOn(Snd, 'hit').mockImplementation(() => {}), () => hitAt(0, 0, true), [true]],
      [vi.spyOn(Snd, 'splat').mockImplementation(() => {}), () => ruptureAt(0, 0, true), [true]],
      [vi.spyOn(Snd, 'boom').mockImplementation(() => {}), () => boomAt(0, 0, 0.9), [0.9]],
      [vi.spyOn(Snd, 'frost').mockImplementation(() => {}), () => frostAt(0, 0, true), [true]],
      [vi.spyOn(Snd, 'zap').mockImplementation(() => {}), () => zapAt(0, 0), []],
      [vi.spyOn(Snd, 'heal').mockImplementation(() => {}), () => healAt(0, 0), []],
      [vi.spyOn(Snd, 'cast').mockImplementation(() => {}), () => castAt(0, 0, 'dark'), ['dark']],
      [vi.spyOn(Snd, 'build').mockImplementation(() => {}), () => buildAt(0, 0, true), [true]],
      [vi.spyOn(Snd, 'coin').mockImplementation(() => {}), () => coinAt(0, 0), []],
      [vi.spyOn(Snd, 'loot').mockImplementation(() => {}), () => lootAt(0, 0, 4), [4]],
    ] as const;
    for (const [spy, fire, args] of spies) {
      const plays = capture(() => fire());
      expect(plays[0]).toBe(plays[N - 1]);
      expect(spy).toHaveBeenCalledTimes(N);
      expect(spy.mock.calls[0]).toEqual(args);
    }
  });
});

it('delivers the first zap per arrival millisecond and keeps other sounds and batches separate', () => {
  vi.useFakeTimers();
  try {
    const at = vi.spyOn(Snd, 'at').mockImplementation((_spot, play) => play());
    const zap = vi.spyOn(Snd, 'zap').mockImplementation(() => {});
    const boom = vi.spyOn(Snd, 'boom').mockImplementation(() => {});
    const far = SOUND_DELAY.minDist * 2;
    groupLightning(true);
    for (let i = 0; i < N; i++) {
      zapAt(i % 2 ? -1 : 1, 0);
      zapAt(i % 2 ? -far : far, 0);
    }
    zapAt(far + 1, 0);
    boomAt(far, 0);
    expect(zap).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(3);
    groupLightning(false);
    zapAt(far, 0);
    vi.runAllTimers();
    expect(zap).toHaveBeenCalledTimes(4);
    expect(boom).toHaveBeenCalledOnce();
    expect(at.mock.calls[1]?.[0].pan).toBeGreaterThan(0);
  } finally {
    groupLightning(false);
    vi.useRealTimers();
  }
});

describe('sound travel delay', () => {
  it('delayFor: instant under minDist, dist / speed after, capped at maxDelay', () => {
    expect(delayFor(0)).toBe(0);
    expect(delayFor(SOUND_DELAY.minDist - 0.01)).toBe(0);
    const mid = SOUND_DELAY.minDist * 2;
    expect(delayFor(mid)).toBeCloseTo(mid / SOUND_DELAY.speed);
    expect(delayFor(SOUND_DELAY.maxDelay * SOUND_DELAY.speed * 10)).toBe(SOUND_DELAY.maxDelay);
  });

  it('far sound plays after its delay with its own arguments, near one at once', () => {
    vi.useFakeTimers();
    try {
      const thump = vi.spyOn(Snd, 'thump').mockImplementation(() => {});
      vi.spyOn(Snd, 'at').mockImplementation((_spot, play) => play());
      const far = SOUND_DELAY.minDist * 2;
      thumpAt(far, 0, 0.25);
      thumpAt(0, 0, 0.5);
      expect(thump.mock.calls).toEqual([[0.5]]);
      vi.advanceTimersByTime(delayFor(far) * 1000 - 1);
      expect(thump).toHaveBeenCalledTimes(1);
      vi.advanceTimersByTime(2);
      expect(thump.mock.calls).toEqual([[0.5], [0.25]]);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('delayed sound state', () => {
  const far = SOUND_DELAY.minDist * 2;

  it('stale: only a sound emitted after the current step', () => {
    expect(stale(5, 5)).toBe(false);
    expect(stale(4, 5)).toBe(false);
    expect(stale(6, 5)).toBe(true);
  });

  it('spot (gain / pan) uses the camera at emit, not at fire', async () => {
    const { CAM } = await import('../render/camera.ts');
    vi.useFakeTimers();
    try {
      vi.spyOn(Snd, 'thump').mockImplementation(() => {});
      const at = vi.spyOn(Snd, 'at').mockImplementation(() => {});
      thumpAt(far, 0, 0.25);
      CAM.tx = far;
      vi.advanceTimersByTime(delayFor(far) * 1000 + 1);
      const spot = at.mock.calls[0]?.[0];
      // listener moved onto the source meanwhile (would be pan 0, gain 1): the spot is the emit-time one
      expect(spot?.pan).toBeGreaterThan(0);
      expect(spot?.gain).toBeLessThan(1);
    } finally {
      CAM.tx = 0;
      vi.useRealTimers();
    }
  });

  it('a rewound G.step drops the delayed sound', () => {
    vi.useFakeTimers();
    const step = G.step;
    try {
      const at = vi.spyOn(Snd, 'at').mockImplementation(() => {});
      G.step = 100;
      thumpAt(far, 0, 0.25);
      G.step = 0;
      vi.advanceTimersByTime(delayFor(far) * 1000 + 1);
      expect(at).not.toHaveBeenCalled();
    } finally {
      G.step = step;
      vi.useRealTimers();
    }
  });
});
