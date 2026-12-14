// Vitest: hero cast poses play for their duration, hold their effects until the release, and brighten the glow.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HERO_VIEW } from '../data/view-units.ts';
import { HERO_ANIM } from '../sim/anim-mode.ts';
import { heroCastMode, heroCastReset, heroCastStart, heroCastStep, heroCastTime, heroGlow } from './hero-view.ts';

const STEP = 1 / 60;
const run = (s: number): void => {
  for (let t = 0; t < s; t += STEP) heroCastStep(STEP);
};

describe('hero cast view', () => {
  beforeEach(heroCastReset);

  it.each(Object.keys(HERO_ANIM) as (keyof typeof HERO_ANIM)[])('%s: effects wait for the release', (key) => {
    const d = HERO_VIEW.cast[key];
    const fx = vi.fn();
    heroCastStart(key, fx);
    expect(heroCastMode()).toBe(HERO_ANIM[key]);
    run(d.release - 2 * STEP);
    expect(fx).not.toHaveBeenCalled();
    expect(heroGlow()).toBeGreaterThan(HERO_VIEW.glow.idle);
    run(3 * STEP);
    expect(fx).toHaveBeenCalledTimes(1);
    run(d.dur - d.release);
    expect(heroCastMode()).toBe(-1);
    expect(fx).toHaveBeenCalledTimes(1);
  });

  it('skills without a pose play their effects at once', () => {
    const fx = vi.fn();
    heroCastStart('aura', fx);
    expect(fx).toHaveBeenCalledTimes(1);
    expect(heroCastMode()).toBe(-1);
  });

  it('a new cast fires the held effects of the one it cuts short and restarts the pose', () => {
    const first = vi.fn();
    heroCastStart('pierce', first);
    run(STEP * 2);
    heroCastStart('flare', vi.fn());
    expect(first).toHaveBeenCalledTimes(1);
    expect(heroCastMode()).toBe(HERO_ANIM.flare);
    expect(heroCastTime()).toBe(0);
  });

  it('the glow eases back to idle after a cast', () => {
    heroCastStart('dawn', () => {});
    run(HERO_VIEW.cast.dawn.dur + HERO_VIEW.glow.peak / HERO_VIEW.glow.fade + 0.1);
    expect(heroGlow()).toBe(HERO_VIEW.glow.idle);
  });
});
