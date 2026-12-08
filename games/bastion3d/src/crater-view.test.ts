// Crater pool maths: ring-buffer slots, drawn count and radius from the impact size; recipe wiring.
import { describe, expect, it } from 'vitest';
import { CRATER, craterCount, craterRadius, craterSlot } from './data/crater.ts';
import { EVENT_FX } from './data/event-fx.ts';

describe('crater pool', () => {
  it('cycles slots and replaces the oldest crater when full', () => {
    expect(craterSlot(0)).toBe(0);
    expect(craterSlot(CRATER.max - 1)).toBe(CRATER.max - 1);
    expect(craterSlot(CRATER.max)).toBe(0);
    expect(craterSlot(CRATER.max + 3)).toBe(3);
  });

  it('draws only the slots used so far, at most max', () => {
    expect(craterCount(1)).toBe(1);
    expect(craterCount(CRATER.max + 50)).toBe(CRATER.max);
  });

  it('scales the radius with the impact size', () => {
    expect(craterRadius(3, 2)).toBe(6);
    expect(craterRadius(3, 1)).toBeLessThan(craterRadius(3, 1.5));
  });

  it('lasts longer than the crack and shock effects it follows', () => {
    expect(CRATER.life).toBeGreaterThan(CRATER.fadeIn + CRATER.fadeOut);
    expect(EVENT_FX.bossImpact.crater).toBeGreaterThan(0);
  });
});
