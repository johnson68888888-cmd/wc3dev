// Armor's diminishing return: one rule for every unit, building and zombie (data/units.ts armorShare).
import { expect, test } from 'vitest';
import { ARMOR_K, ARMOR_SOFT, armorShare } from '../data/units.ts';

test('armor counts in full up to the soft cap and at its rate past it', () => {
  expect(armorShare(0)).toBe(1);
  expect(armorShare(ARMOR_SOFT.at)).toBeCloseTo(1 / (1 + ARMOR_SOFT.at * ARMOR_K));
  const past = ARMOR_SOFT.at + 10;
  expect(armorShare(past)).toBeCloseTo(1 / (1 + (ARMOR_SOFT.at + 10 * ARMOR_SOFT.rate) * ARMOR_K));
  expect(armorShare(past)).toBeLessThan(armorShare(ARMOR_SOFT.at));
});
