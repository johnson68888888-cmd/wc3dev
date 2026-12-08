// play(): visuals are skipped off screen, sounds and shake rules are kept.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const calls: string[] = [];
let seen = true;
vi.mock('./particles.ts', () => ({
  fxBlood: () => calls.push('blood'),
  fxSparks: () => calls.push('sparks'),
  fxDust: () => calls.push('dust'),
  fxSmoke: () => calls.push('smoke'),
  fxEmbers: () => calls.push('embers'),
}));
vi.mock('./fx.ts', () => ({
  fxCrack: () => calls.push('crack'),
  fxDebris: () => calls.push('debris'),
  fxFlash: () => calls.push('flash'),
  fxShock: () => calls.push('shock'),
}));
vi.mock('./in-view.ts', () => ({ inView: () => seen }));
vi.mock('./heights.ts', () => ({ groundY: () => 0 }));
vi.mock('./camera.ts', () => ({ CAM: { tx: 0, tz: 0, yaw: 0 }, camShake: () => calls.push('shake') }));
vi.mock('./sound.ts', () => ({
  Snd: { at: (_s: unknown, p: () => void) => p(), thump: () => calls.push('thump') },
}));

const { play } = await import('./fx-play.ts');
const { EVENT_FX } = await import('./data/event-fx.ts');

beforeEach(() => {
  calls.length = 0;
});

describe('play', () => {
  it('spawns no particles off screen but keeps the sound', () => {
    seen = false;
    play(EVENT_FX.zombieDie, 500, 0, 500);
    expect(calls).toEqual([]);
    play(EVENT_FX.fatDie, 500, 0, 500);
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
});
