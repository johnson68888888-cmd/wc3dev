// play(): visuals are skipped off screen, sounds and shake rules are kept.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const calls: string[] = [];
let seen = true;
vi.mock('./particles.ts', () => ({
  fxBlood: () => calls.push('blood'),
  fxSparks: () => calls.push('sparks'),
  fxDust: () => calls.push('dust'),
  fxEmbers: () => calls.push('embers'),
}));
vi.mock('./fx.ts', () => ({
  fxCrack: () => calls.push('crack'),
  fxDebris: () => calls.push('debris'),
  fxFlash: () => calls.push('flash'),
  fxShock: () => calls.push('shock'),
}));
vi.mock('../boss/crater-view.ts', () => ({ stampCrater: () => calls.push('crater') }));
vi.mock('../buildings/rubble-view.ts', () => ({ fxRubble: () => calls.push('rubble') }));
vi.mock('../render/in-view.ts', () => ({ inView: () => seen }));
vi.mock('../world/heights.ts', () => ({ groundY: () => 0 }));
vi.mock('../render/camera.ts', () => ({ CAM: { tx: 0, tz: 0, yaw: 0 }, camShake: () => calls.push('shake') }));
vi.mock('../audio/sound.ts', () => ({
  Snd: {
    at: (_s: unknown, p: () => void) => p(),
    thump: () => calls.push('thump'),
    slam: () => calls.push('slam'),
    crash: () => calls.push('crash'),
  },
}));

const { play } = await import('./fx-play.ts');
const { EVENT_FX } = await import('../data/event-fx.ts');

beforeEach(() => {
  calls.length = 0;
});

describe('play', () => {
  it('spawns no particles off screen but keeps the sound', () => {
    seen = false;
    play(EVENT_FX.zombieDie, 10, 0, 10);
    expect(calls).toEqual([]);
    play(EVENT_FX.fatDie, 10, 0, 10);
    expect(calls).toEqual(['thump']);
  });

  it('plays the whole recipe on screen', () => {
    seen = true;
    play(EVENT_FX.zombieDie, 0, 0, 0);
    expect(calls).toEqual(['blood', 'dust']);
    calls.length = 0;
    play(EVENT_FX.fatDie, 0, 0, 0);
    expect(calls).toEqual(['blood', 'dust', 'thump']);
  });

  it('leaves a rubble heap only for recipes that have one', () => {
    seen = true;
    play(EVENT_FX.ruin, 0, 0, 0, 3);
    expect(calls).toContain('rubble');
    calls.length = 0;
    play(EVENT_FX.zombieDie, 0, 0, 0);
    expect(calls).not.toContain('rubble');
  });

  it('leaves a crater only for the boss impact', () => {
    seen = true;
    play(EVENT_FX.bossImpact, 0, 0, 0);
    expect(calls).toContain('crater');
    calls.length = 0;
    play(EVENT_FX.zombieDie, 0, 0, 0);
    expect(calls).not.toContain('crater');
  });
});
