// Vitest: scorch mark ring slots and the scorch numbers.
import { describe, expect, it } from 'vitest';
import { FIRE } from '../data/fire.ts';
import { SCORCH } from '../data/scorch.ts';
import { ringSlot } from '../fx/present-logic.ts';

describe('ringSlot', () => {
  it('fills slots in order, then overwrites the oldest first', () => {
    for (let n = 0; n < SCORCH.max; n++) expect(ringSlot(n, SCORCH.max)).toBe(n);
    expect(ringSlot(SCORCH.max, SCORCH.max)).toBe(0);
    expect(ringSlot(SCORCH.max + 3, SCORCH.max)).toBe(3);
    expect(ringSlot(5 * SCORCH.max - 1, SCORCH.max)).toBe(SCORCH.max - 1);
  });
});

describe('SCORCH', () => {
  it('grows in over the tree burn time and outlasts it, faster in rain', () => {
    expect(SCORCH.grow).toBe(FIRE.burn);
    expect(SCORCH.life).toBeGreaterThan(SCORCH.grow);
    expect(SCORCH.fadeOut).toBeLessThan(SCORCH.life);
    expect(SCORCH.rain).toBeGreaterThan(1);
    expect(SCORCH.life / SCORCH.rain).toBeGreaterThan(SCORCH.fadeOut / SCORCH.rain);
  });
});
