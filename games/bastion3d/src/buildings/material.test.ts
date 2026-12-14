// Building material: every key has one, wood takes more normal / less siege damage than stone, bDamage applies it.

import { expect, test } from 'vitest';
import { BDEF, type BuildingKey } from '../data/buildings.ts';
import { ATTACK_TYPES, BUILDING_ARMOR, dmgMul } from '../data/damage.ts';
import { BLD_MATERIAL, MATERIAL_TAKE, materialMul } from '../data/material.ts';
import { findSpot, withHero } from '../dev/test-fixtures.ts';
import { bDamage, placeBuilding } from './buildings.ts';

const KEYS = Object.keys(BDEF) as BuildingKey[];

test('every building key has a material', () => {
  expect(Object.keys(BLD_MATERIAL).sort()).toEqual([...KEYS].sort());
  for (const k of KEYS) expect(Object.keys(MATERIAL_TAKE)).toContain(BLD_MATERIAL[k]);
});

test('wood takes more normal damage than stone, siege reverses it', () => {
  expect(materialMul('house', 'normal')).toBeGreaterThan(materialMul('tower', 'normal'));
  expect(materialMul('house', 'siege')).toBeLessThan(materialMul('tower', 'siege'));
  for (const atk of ['pierce', 'magic', 'chaos'] as const)
    expect(materialMul('house', atk)).toBe(materialMul('tower', atk));
});

test('bDamage hp loss follows armor and material', () => {
  withHero();
  for (const key of ['house', 'tower'] as const) {
    const b = placeBuilding(key, ...findSpot(key), true);
    for (const atk of ATTACK_TYPES) {
      b.hp = b.mhp;
      bDamage(b, 10, atk);
      expect(b.mhp - b.hp).toBeCloseTo(10 * dmgMul(atk, BUILDING_ARMOR) * materialMul(key, atk));
    }
  }
});
