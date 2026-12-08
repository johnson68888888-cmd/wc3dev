// Vitest: horde dust chance is 0 in rain, snow and when slow, rises with speed and body size.

import { describe, expect, it } from 'vitest';
import { HORDE_DUST as HD } from './data/horde-dust.ts';
import { dustChance, dustSize, dustWeather } from './horde-dust.ts';

const RAD = HD.radRef;
const fast = HD.minSpd + 1;

describe('horde dust', () => {
  it('none in rain or snow', () => {
    expect(dustChance(fast, 'rain', RAD)).toBe(0);
    expect(dustChance(fast, 'snow', RAD)).toBe(0);
    expect(dustChance(fast, 'clear', RAD)).toBeGreaterThan(0);
    expect(dustChance(fast, 'fog', RAD)).toBeGreaterThan(0);
  });
  it('none when standing or slow', () => {
    expect(dustChance(0, 'clear', RAD)).toBe(0);
    expect(dustChance(HD.minSpd, 'clear', RAD)).toBe(0);
  });
  it('more speed, higher chance, capped at 1', () => {
    expect(dustChance(fast + 1, 'clear', RAD)).toBeGreaterThan(dustChance(fast, 'clear', RAD));
    expect(dustChance(1e6, 'clear', RAD)).toBe(1);
  });
  it('bigger body, bigger and likelier puff', () => {
    expect(dustChance(fast, 'clear', RAD * 2)).toBeGreaterThan(dustChance(fast, 'clear', RAD));
    expect(dustSize(RAD * 2)).toBeGreaterThan(dustSize(RAD));
    expect(dustSize(RAD)).toBe(HD.size);
  });
  it('weather follows the played map: snow biome wins, else the sky', () => {
    expect(dustWeather('snow', 'clear')).toBe('snow');
    expect(dustWeather('temperate', 'rain')).toBe('rain');
    expect(dustWeather('temperate', 'clear')).toBe('clear');
  });
});
