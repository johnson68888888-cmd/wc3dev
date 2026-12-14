// Vitest: horde dust chance is 0 in rain, snow and when slow, rises with speed and body size.

import { describe, expect, it } from 'vitest';
import { HORDE_DUST as HD } from '../data/horde-dust.ts';
import { dustChance, dustSize, dustWeather } from './horde-dust.ts';

const RAD = HD.radRef;
const fast = HD.minSpd + 1;
const DT = HD.refDt;

describe('horde dust', () => {
  it('none in rain or snow', () => {
    expect(dustChance(fast, 'rain', RAD, DT)).toBe(0);
    expect(dustChance(fast, 'snow', RAD, DT)).toBe(0);
    expect(dustChance(fast, 'clear', RAD, DT)).toBeGreaterThan(0);
    expect(dustChance(fast, 'fog', RAD, DT)).toBeGreaterThan(0);
  });
  it('none when standing or slow', () => {
    expect(dustChance(0, 'clear', RAD, DT)).toBe(0);
    expect(dustChance(HD.minSpd, 'clear', RAD, DT)).toBe(0);
  });
  it('more speed, higher chance, capped at 1', () => {
    expect(dustChance(fast + 1, 'clear', RAD, DT)).toBeGreaterThan(dustChance(fast, 'clear', RAD, DT));
    expect(dustChance(1e6, 'clear', RAD, DT)).toBe(1);
  });
  it('bigger body, bigger and likelier puff', () => {
    expect(dustChance(fast, 'clear', RAD * 2, DT)).toBeGreaterThan(dustChance(fast, 'clear', RAD, DT));
    expect(dustSize(RAD * 2)).toBeGreaterThan(dustSize(RAD));
    expect(dustSize(RAD)).toBe(HD.size);
  });
  it('dt = refDt is the base chance; a second of visits puffs equally at any frame rate', () => {
    const base = Math.min(1, HD.chance * (fast - HD.minSpd));
    expect(dustChance(fast, 'clear', RAD, HD.refDt)).toBeCloseTo(base, 12);
    const none = (fps: number): number => (1 - dustChance(fast, 'clear', RAD, 1 / fps)) ** fps;
    expect(none(144)).toBeCloseTo(none(20), 9);
    expect(1 - none(20)).toBeCloseTo(1 - (1 - base) ** (1 / HD.refDt), 9);
    expect(dustChance(fast, 'clear', RAD, 1 / 144)).toBeLessThan(dustChance(fast, 'clear', RAD, 1 / 20));
  });
  it('weather follows the played map: snow biome wins, else the sky', () => {
    expect(dustWeather('snow', 'clear')).toBe('snow');
    expect(dustWeather('temperate', 'rain')).toBe('rain');
    expect(dustWeather('temperate', 'clear')).toBe('clear');
  });
});
