// Vitest: floating combat text decisions (fan-out, life, fade, transform) from the FLOAT_TEXT table.
import { describe, expect, it } from 'vitest';
import { FLOAT_TEXT } from './data/view.ts';
import {
  fanOffset,
  floatDamageText,
  floatDone,
  floatHeight,
  floatLife,
  floatOpacity,
  floatTransform,
} from './float-text-logic.ts';

describe('float text', () => {
  it('fans labels out around the middle, repeating every `fan` labels', () => {
    const row = Array.from({ length: FLOAT_TEXT.fan }, (_, n) => fanOffset(n));
    expect(row.reduce((a, b) => a + b, 0)).toBeCloseTo(0);
    expect(row[0]).toBe(-row[FLOAT_TEXT.fan - 1]);
    expect(fanOffset(FLOAT_TEXT.fan)).toBe(row[0]);
    expect(row[1] - row[0]).toBe(FLOAT_TEXT.fanPx);
  });

  it('crits stay up longer than hits and dodges', () => {
    expect(floatLife('crit')).toBe(FLOAT_TEXT.critLife);
    expect(floatLife('hit')).toBe(FLOAT_TEXT.life);
    expect(floatLife('miss')).toBe(FLOAT_TEXT.life);
  });

  it('rises linearly from its start height', () => {
    expect(floatHeight(2, 0)).toBe(2);
    expect(floatHeight(2, 1)).toBe(2 + FLOAT_TEXT.rise);
  });

  it('ends when the life is spent or the anchor is behind the camera', () => {
    expect(floatDone(0.5, 1, 0.5)).toBe(false);
    expect(floatDone(1, 1, 0.5)).toBe(true);
    expect(floatDone(0.1, 1, 1.01)).toBe(true);
    expect(floatDone(0.1, 1, 1)).toBe(false);
  });

  it('fades quadratically from opaque to clear', () => {
    expect(floatOpacity(0, 1)).toBe('1.00');
    expect(floatOpacity(0.5, 1)).toBe('0.75');
    expect(floatOpacity(1, 1)).toBe('0.00');
  });

  it('places the label bottom-centre at the fanned screen point', () => {
    expect(floatTransform(100, 50.04, -10)).toBe('translate(90.0px, 50.0px) translate(-50%, -100%)');
  });

  it('rounds damage and marks crits', () => {
    expect(floatDamageText(12.6, 'hit')).toBe('13');
    expect(floatDamageText(12.6, 'crit')).toBe('13!');
  });
});
