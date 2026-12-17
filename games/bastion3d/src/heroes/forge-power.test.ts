// Verify the three independent equipment channels and the timing of the max-rank reveal without a renderer.
import { expect, test } from 'vitest';
import { UPGRADE } from '../data/forge.ts';
import { FROST_CUT, FORGE_LIGHT as L } from '../data/forge-art.ts';
import { cutPhase, ForgePower, signature } from './forge-power.ts';

const [, low, mid, high] = UPGRADE.tiers;

test('a single maxed chest or leg slot grants the guardian, never the weapon sweep', () => {
  for (const i of [3, 4]) {
    const slots = [0, 0, 0, 0, 0, 0];
    slots[i] = high;
    const p = new ForgePower();
    p.update(slots, true, L.rise);
    expect(signature(p.suit)).toBe(1);
    expect(cutPhase(slots[0], true, 0)).toBe(-1);
  }
});

test('a maxed blade alone sweeps only around the contact frame and honours the effects switch', () => {
  const p = new ForgePower();
  p.update([high, 0, 0, 0, 0, 0], true, L.rise);
  expect(signature(p.suit)).toBe(0);
  expect(cutPhase(high, true, -FROST_CUT.lead)).toBe(0);
  expect(cutPhase(high, true, 0)).toBeGreaterThan(0);
  expect(cutPhase(high, true, FROST_CUT.life)).toBe(-1);
  expect(cutPhase(high, true, -FROST_CUT.lead - 0.01)).toBe(-1);
  expect(cutPhase(high, false, 0)).toBe(-1);
  expect(cutPhase(high - 1, true, 0)).toBe(-1);
});

test('weapon gleam unlocks first, the higher armour piece and the visor advance separately', () => {
  const p = new ForgePower();
  p.update([low, high, low, low, low, high], true, L.rise);
  expect(p).toMatchObject({ weapon: L.low, suit: 0, helm: 0 });
  p.update([mid, 0, high, mid, low, 0], true, L.rise);
  expect(p).toMatchObject({ weapon: L.mid, suit: L.mid, helm: L.high });
  expect(signature(p.suit)).toBe(0);
  p.update([0, 0, mid, low, high, 0], true, L.rise);
  expect(p).toMatchObject({ weapon: 0, suit: L.high, helm: L.mid });
  expect(signature(p.suit)).toBe(1);
});

test('the max effect fades in by the end of the forge beat and vanishes on disable or death', () => {
  const p = new ForgePower();
  const levels = [high, 0, high, high, 0, 0];
  p.update(levels, true, L.rise * 0.85);
  expect(signature(p.weapon)).toBeGreaterThan(0);
  expect(signature(p.weapon)).toBeLessThan(1);
  p.update(levels, true, L.rise * 0.15);
  expect(signature(p.weapon)).toBeCloseTo(1);
  p.update(levels, false, 0);
  expect(p).toMatchObject({ weapon: 0, suit: 0, helm: 0 });
  p.update(levels, true, 0);
  expect(signature(p.helm)).toBe(1);
});
