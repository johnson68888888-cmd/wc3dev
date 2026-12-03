// Tests: procedural geometry builders.
import { describe, expect, it } from 'vitest';
import { roughBox, tag, tubeGeo } from './index.js';

describe('procgeo', () => {
  it('tubeGeo builds an indexed geometry with finite positions', () => {
    const g = tubeGeo(
      [
        [0, 0, 0],
        [0, 1, 0],
        [0.2, 2, 0],
      ],
      () => 0.2,
      { tub: 16, rad: 8 },
    );
    const pos = g.getAttribute('position').array;
    expect(g.index).not.toBeNull();
    expect(pos.length).toBeGreaterThan(0);
    expect(pos.every(Number.isFinite)).toBe(true);
  });
  it('tag adds crowd attributes', () => {
    const g = tag(roughBox(1, 1, 1), 3, [0.5, 0.4, 0.3], 1);
    const n = g.getAttribute('position').count;
    expect(g.getAttribute('aPart').count).toBe(n);
    expect(g.getAttribute('aSkin').getX(0)).toBe(1);
  });
});
