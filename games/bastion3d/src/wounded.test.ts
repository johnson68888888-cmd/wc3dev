// Wounded soldiers (hp below WOUNDED.below of max) walk at WOUNDED.spd; the hero and healthy soldiers are unaffected.
import { beforeEach, expect, test } from 'vitest';
import { WOUNDED } from './data/wounded.ts';
import { newGame } from './game.ts';
import { soldierSpeed } from './slope-speed.ts';
import { uSpawn } from './units.ts';

beforeEach(() => newGame(1, 5));

test('full-hp soldier is unchanged, at the threshold too, below it is slower', () => {
  const s = uSpawn('ranger', 0, 0);
  const full = soldierSpeed(s, 1, 0);
  s.hp = WOUNDED.below * s.def.hp;
  expect(soldierSpeed(s, 1, 0)).toBe(full);
  s.hp = WOUNDED.below * s.def.hp - 0.01;
  expect(soldierSpeed(s, 1, 0)).toBeCloseTo(full * WOUNDED.spd, 6);
});

test('the hero is exempt', () => {
  const h = uSpawn('hero', 0, 0);
  const full = soldierSpeed(h, 1, 0);
  h.hp = 1;
  expect(soldierSpeed(h, 1, 0)).toBe(full);
});
