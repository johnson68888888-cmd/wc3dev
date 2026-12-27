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
vi.mock('../render/in-view.ts', () => ({ inView: () => seen }));
vi.mock('../world/heights.ts', () => ({ groundY: () => 0 }));
vi.mock('../render/camera.ts', () => ({ CAM: { tx: 0, tz: 0, yaw: 0 }, camShake: () => calls.push('shake') }));
vi.mock('../audio/sound.ts', () => ({
  Snd: {
    on: true,
    at: (_s: unknown, p: () => void) => p(),
    thump: () => calls.push('thump'),
    slam: () => calls.push('slam'),
    crash: () => calls.push('crash'),
    boom: () => calls.push('boom'),
    frost: (h: boolean) => calls.push(h ? 'frostHeavy' : 'frost'),
    zap: () => calls.push('zap'),
    heal: () => calls.push('heal'),
    splat: (f: boolean) => calls.push(f ? 'splatFire' : 'splat'),
    cast: (k: string) => calls.push(`cast:${k}`),
    hit: (c: boolean) => calls.push(c ? 'crit' : 'hit'),
    slash: () => calls.push('slash'),
    coin: () => calls.push('coin'),
    loot: (t: number) => calls.push(`loot:${t}`),
    build: (u: boolean) => calls.push(u ? 'upgrade' : 'build'),
    alert: () => calls.push('alert'),
    fanfare: (k: string) => calls.push(`fanfare:${k}`),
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

  it('leaves a crater only for the boss impact', () => {
    seen = true;
    play(EVENT_FX.bossImpact, 0, 0, 0);
    expect(calls).toContain('crater');
    calls.length = 0;
    play(EVENT_FX.zombieDie, 0, 0, 0);
    expect(calls).not.toContain('crater');
  });

  it('dispatches semantic combat, magic and loot recipe sounds', () => {
    seen = false;
    play(EVENT_FX.splash, 0, 0, 0);
    play(EVENT_FX.frostnovaCast, 0, 0, 0);
    play(EVENT_FX.chainHit, 0, 0, 0);
    play(EVENT_FX.pierceCast, 0, 0, 0);
    // Silenced by design: ordinary non-crit hit and heal play visuals only
    play(EVENT_FX.zombieHit, 0, 0, 0);
    play(EVENT_FX.heroHeal, 0, 0, 0);
    expect(calls).toEqual(['boom', 'frostHeavy', 'zap', 'cast:arcane']);
  });
});
