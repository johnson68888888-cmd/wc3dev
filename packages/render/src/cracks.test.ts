// Impacts: a ring of slam slots that overwrites the oldest one.
import { describe, expect, it } from 'vitest';
import { Impacts } from './cracks.ts';

describe('Impacts', () => {
  it('starts unused and overwrites the oldest slot', () => {
    const imp = new Impacts(2);
    expect(imp.slots.every((s) => s.z < -50)).toBe(true);
    imp.add(1, 2, 10);
    imp.add(3, 4, 11, 0.5);
    imp.add(5, 6, 12);
    expect(imp.slots.map((s) => s.toArray())).toEqual([
      [5, 6, 12, 1],
      [3, 4, 11, 0.5],
    ]);
  });
});
