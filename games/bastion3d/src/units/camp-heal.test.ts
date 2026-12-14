// Camp healing: a wounded soldier by a lit brazier regains hp; far from it, or with a zombie close, it does not.
import { beforeEach, expect, test } from 'vitest';
import { BLD, placeBuilding } from '../buildings/buildings.ts';
import { HEAL } from '../data/camp-heal.ts';
import { dummy, freshGame } from '../dev/test-fixtures.ts';
import { campHealStep } from './camp-heal.ts';
import { uSpawn } from './units.ts';

const AT = 30;

beforeEach(() => {
  freshGame(true);
  for (const b of BLD) b.alive = false;
  placeBuilding('brazier', AT, AT, true);
});

const wounded = (x: number, z: number) => {
  const s = uSpawn('ranger', x, z);
  s.hp = s.def.hp / 2;
  return s;
};

test('a soldier near a lit brazier heals hps per second, capped at max', () => {
  const s = wounded(AT + HEAL.r - 1, AT);
  const hp0 = s.hp;
  campHealStep(1);
  expect(s.hp).toBeCloseTo(hp0 + HEAL.hps, 6);
  campHealStep(1e6);
  expect(s.hp).toBe(s.def.hp);
});

test('a soldier beyond HEAL.r does not heal', () => {
  const s = wounded(AT + HEAL.r + 2, AT);
  const hp0 = s.hp;
  campHealStep(1);
  expect(s.hp).toBe(hp0);
});

test('a zombie within HEAL.calm stops the healing', () => {
  const s = wounded(AT + 1, AT);
  const hp0 = s.hp;
  dummy(AT + HEAL.calm - 3, AT);
  campHealStep(1);
  expect(s.hp).toBe(hp0);
});
