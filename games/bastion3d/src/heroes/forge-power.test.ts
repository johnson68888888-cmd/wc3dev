// Verify the three independent equipment channels and the timing of the max-rank reveal without a renderer.
import { expect, test } from 'vitest';
import { UPGRADE } from '../data/forge.ts';
import { FROST_CUT, FORGE_LIGHT as L } from '../data/forge-art.ts';
import { cutPhase, ForgePower, signature } from './forge-power.ts';

const [, low, mid, high] = UPGRADE.tiers;

test('the downswing passes contact once and fades before the blade rises again', () => {
  const { lead, fall, life } = FROST_CUT;
  const touch = cutPhase(1, 0);
  expect(cutPhase(1, -lead / 2)).toBeLessThan(touch);
  expect(cutPhase(1, fall)).toBeGreaterThan(touch);
  expect(cutPhase(1, fall)).toBeLessThan(1);
  expect(cutPhase(1, life + 0.01)).toBe(-1);
});

test('a single maxed chest or leg slot grants the guardian, with its own stroke but no weapon upgrade', () => {
  for (const i of [3, 4]) {
    const slots = [0, 0, 0, 0, 0, 0];
    slots[i] = high;
    const p = new ForgePower();
    p.update(slots, true, L.rise);
    expect(signature(p.suit)).toBe(1);
    expect(cutPhase(signature(p.suit), 0)).toBeGreaterThan(0);
    expect(signature(p.weapon)).toBe(0);
  }
});

test('a maxed blade alone sweeps only around the contact frame and honours the effects switch', () => {
  const p = new ForgePower();
  p.update([high, 0, 0, 0, 0, 0], true, L.rise);
  expect(signature(p.suit)).toBe(0);
  expect(cutPhase(signature(p.weapon), -FROST_CUT.lead)).toBe(0);
  expect(cutPhase(signature(p.weapon), 0)).toBeGreaterThan(0);
  expect(cutPhase(signature(p.weapon), FROST_CUT.life)).toBe(-1);
  expect(cutPhase(signature(p.weapon), -FROST_CUT.lead - 0.01)).toBe(-1);
  expect(cutPhase(0, 0)).toBe(-1);
  p.update([high - 1, 0, 0, 0, 0, 0], true, 0);
  expect(cutPhase(signature(p.weapon), 0)).toBe(-1);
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
