// Vitest: footstep stride counting, per-walker carry-over and the ground a step lands on.
import { describe, expect, it } from 'vitest';
import { FOOTSTEP } from '../data/footstep.ts';
import { stepMark, strideCount, strideRest, surfaceFor, walkerStep } from './footsteps.ts';

const S = FOOTSTEP.stride;

describe('stride', () => {
  it('one step per stride length walked, the remainder carried over', () => {
    expect(strideCount(0, S * 0.99, S)).toBe(0);
    expect(strideCount(0, S, S)).toBe(1);
    expect(strideCount(S * 0.6, S * 0.6, S)).toBe(1);
    expect(strideRest(S * 0.6, S * 0.6, S)).toBeCloseTo(S * 0.2);
    expect(strideCount(0, 0, S)).toBe(0);
  });

  it('a teleport restarts the count', () => {
    expect(strideRest(S * 0.9, FOOTSTEP.jump, S)).toBe(0);
  });
});

describe('walkerStep', () => {
  it('steps every stride along a straight walk, not when standing still, not on the first sighting', () => {
    const slot = 3;
    const id = 1001;
    expect(walkerStep(slot, id, 0, 0)).toBe(false);
    let steps = 0;
    const d = S / 4;
    for (let i = 1; i <= 40; i++) steps += +walkerStep(slot, id, i * d, 0);
    expect(steps).toBe(10);
    for (let i = 0; i < 20; i++) expect(walkerStep(slot, id, 40 * d, 0)).toBe(false);
  });

  it('a reused slot (new id) and a jump do not step; slots beyond the initial table work', () => {
    expect(walkerStep(0, 1, 0, 0)).toBe(false);
    expect(walkerStep(0, 2, 100, 100)).toBe(false);
    expect(walkerStep(0, 2, 100 + FOOTSTEP.jump, 100)).toBe(false);
    expect(walkerStep(5000, 9, 0, 0)).toBe(false);
    expect(walkerStep(5000, 9, S, 0)).toBe(true);
  });
});

describe('surfaceFor', () => {
  const c = FOOTSTEP.cobble;
  it('snow biome beats rain beats cobble beats dirt', () => {
    expect(surfaceFor('snow', 'rain', 1)).toBe('snow');
    expect(surfaceFor('temperate', 'rain', 1)).toBe('wet');
    expect(surfaceFor('temperate', 'clear', c)).toBe('stone');
    expect(surfaceFor('temperate', 'fog', c - 0.01)).toBe('dirt');
    expect(surfaceFor('temperate', 'snow', 0)).toBe('dirt');
  });
  it('keeps puddles after rain until the surface dries or snow covers them', () => {
    expect(surfaceFor('temperate', 'clear', 1, FOOTSTEP.soaked)).toBe('wet');
    expect(surfaceFor('temperate', 'fog', 1, FOOTSTEP.soaked - 0.01)).toBe('stone');
    expect(surfaceFor('temperate', 'snow', 0, 1, true)).toBe('snow');
    expect(surfaceFor('temperate', 'clear', 1, 0, true)).toBe('snow');
  });
});

describe('stepMark', () => {
  it('prints in snow and mud, dusts on dry dirt, leaves nothing on stone', () => {
    expect(stepMark('snow')).toBe('print');
    expect(stepMark('wet')).toBe('print');
    expect(stepMark('dirt')).toBe('dust');
    expect(stepMark('stone')).toBeNull();
  });
});
