// Vitest: threat -> soundtrack mood: score from the data table, enter / exit hysteresis, minimum holds, overrides.
import { describe, expect, it } from 'vitest';
import { MOOD } from './data/music.ts';
import { freshMoodState, type MoodInput, moodStep, threatScore } from './music-mood.ts';

const calm = (): MoodInput => ({ over: false, boss: false, night: false, near: 0, waveOn: false, heroHp: 1 });
const crowd = (): MoodInput => ({ ...calm(), near: Math.ceil(MOOD.enter / MOOD.perZombie) });

describe('threat score', () => {
  it('sums zombies near the base, a wave in progress and a low hero', () => {
    expect(threatScore(calm())).toBe(0);
    expect(threatScore({ ...calm(), near: 3 })).toBeCloseTo(3 * MOOD.perZombie);
    expect(threatScore({ ...calm(), waveOn: true })).toBe(MOOD.wave);
    expect(threatScore({ ...calm(), heroHp: MOOD.heroLow - 0.01 })).toBe(MOOD.hero);
    expect(threatScore({ ...calm(), heroHp: MOOD.heroLow })).toBe(0);
  });
});

describe('moodStep', () => {
  it('is calm by day, dark at night, tense under threat', () => {
    expect(moodStep(freshMoodState(), calm(), 100)).toBe('calm');
    expect(moodStep(freshMoodState(), { ...calm(), night: true }, 100)).toBe('dark');
    expect(moodStep(freshMoodState(), crowd(), 100)).toBe('tense');
    expect(moodStep(freshMoodState(), { ...crowd(), night: true }, 100)).toBe('tense');
  });

  it('game over and the boss override a threat', () => {
    expect(moodStep(freshMoodState(), { ...crowd(), over: true }, 100)).toBe('none');
    expect(moodStep(freshMoodState(), { ...crowd(), boss: true }, 100)).toBe('battle');
  });

  it('a score between exit and enter keeps whichever mood it is in', () => {
    const mid: MoodInput = { ...calm(), near: Math.floor((MOOD.enter - 0.01) / MOOD.perZombie) };
    expect(threatScore(mid)).toBeGreaterThanOrEqual(MOOD.exit);
    expect(threatScore(mid)).toBeLessThan(MOOD.enter);
    const st = freshMoodState();
    expect(moodStep(st, mid, 100)).toBe('calm');
    moodStep(st, crowd(), 101);
    expect(moodStep(st, mid, 101 + MOOD.holdTense + 5)).toBe('tense');
  });

  it('stays tense for the minimum hold after the threat is gone, then calms', () => {
    const st = freshMoodState();
    expect(moodStep(st, crowd(), 100)).toBe('tense');
    expect(moodStep(st, calm(), 100 + MOOD.holdTense - 1)).toBe('tense');
    expect(moodStep(st, calm(), 100 + MOOD.holdTense)).toBe('calm');
  });

  it('does not flap back to tense before the calm hold ends', () => {
    const st = freshMoodState();
    moodStep(st, crowd(), 100);
    const t = 100 + MOOD.holdTense;
    expect(moodStep(st, calm(), t)).toBe('calm');
    expect(moodStep(st, crowd(), t + MOOD.holdCalm - 1)).toBe('calm');
    expect(moodStep(st, crowd(), t + MOOD.holdCalm)).toBe('tense');
  });

  it('a new game (time restarts) does not stay locked', () => {
    const st = freshMoodState();
    moodStep(st, crowd(), 500);
    expect(moodStep(st, calm(), 0)).toBe('tense');
    expect(moodStep(st, calm(), MOOD.holdTense)).toBe('calm');
  });
});
