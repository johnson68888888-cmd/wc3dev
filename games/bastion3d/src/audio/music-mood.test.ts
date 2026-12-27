// Vitest: threat -> soundtrack mood: score from the data table, enter / exit hysteresis, minimum holds, overrides.
import { rng } from '@wc3dev/core';
import { describe, expect, it } from 'vitest';
import { MOOD } from '../data/music.ts';
import {
  freshMoodState,
  type MoodInput,
  moodStep,
  NEAR_CELL,
  type NearResult,
  nearBase,
  threatScore,
} from './music-mood.ts';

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

const HALF = 96;
const COLS = (2 * HALF) / NEAR_CELL;
const NZ = 3000;
const NB = 40;
const ACTIVE = 1;
const DYING = 2;
const rnd = rng(7);
const span = (half: number): number => (rnd() - 0.5) * 2 * half;
const bx = Float32Array.from({ length: NB }, () => span(HALF - 10));
const bz = Float32Array.from({ length: NB }, () => span(HALF - 10));
const zx = Float32Array.from({ length: NZ }, () => span(HALF * 0.999));
const zz = Float32Array.from({ length: NZ }, () => span(HALF * 0.999));
const zs = Uint8Array.from({ length: NZ }, () => (rnd() < 0.8 ? ACTIVE : rnd() < 0.5 ? 0 : DYING));

function runNear(wave: ArrayLike<number> = new Uint8Array(NZ), listen?: (i: number) => void): NearResult {
  const out: NearResult = { near: 0, waveOn: true };
  nearBase(
    new Uint8Array(COLS * COLS),
    COLS,
    HALF,
    MOOD.radius,
    bx,
    bz,
    NB,
    zx,
    zz,
    zs,
    wave,
    NZ,
    ACTIVE,
    DYING,
    out,
    listen,
  );
  return out;
}

/** active zombies for which `within(dx, dz)` holds against some building, the offset taken by `off` */
function bruteNear(off: (a: number, b: number) => number, within: (dx: number, dz: number) => boolean): number {
  let n = 0;
  for (let i = 0; i < NZ; i++) {
    if (zs[i] !== ACTIVE) continue;
    for (let b = 0; b < NB; b++) {
      if (within(off(zx[i], bx[b]), off(zz[i], bz[b]))) {
        n++;
        break;
      }
    }
  }
  return n;
}
const exact = (d: number): number =>
  bruteNear(
    (a, b) => a - b,
    (dx, dz) => dx * dx + dz * dz <= d * d,
  );
const cellModel = (): number =>
  bruteNear(
    (a, b) => Math.floor((a + HALF) / NEAR_CELL) - Math.floor((b + HALF) / NEAR_CELL),
    (dx, dz) => dx * dx + dz * dz <= (MOOD.radius / NEAR_CELL) ** 2,
  );

describe('nearBase (coarse grid count)', () => {
  it('equals the cell-model brute force exactly', () => {
    expect(runNear().near).toBe(cellModel());
    expect(runNear().near).toBeGreaterThan(100);
  });

  it('shares only active rows with the listener without changing the strategic count', () => {
    const rows: number[] = [];
    const score = runNear(undefined, (i) => rows.push(i));
    expect(score).toEqual(runNear());
    expect(rows).toEqual(Array.from(zs.keys()).filter((i) => zs[i] === ACTIVE));
  });

  it('stays within one cell diagonal of the exact distance count', () => {
    const slack = Math.SQRT2 * NEAR_CELL;
    expect(runNear().near).toBeGreaterThanOrEqual(exact(MOOD.radius - slack));
    expect(runNear().near).toBeLessThanOrEqual(exact(MOOD.radius + slack));
  });

  it('waveOn: a live wave zombie counts, a dying one does not', () => {
    expect(runNear().waveOn).toBe(false);
    const wave = new Uint8Array(NZ);
    wave[zs.indexOf(DYING)] = 1;
    expect(runNear(wave).waveOn).toBe(false);
    wave[zs.indexOf(ACTIVE)] = 1;
    expect(runNear(wave).waveOn).toBe(true);
  });
});
