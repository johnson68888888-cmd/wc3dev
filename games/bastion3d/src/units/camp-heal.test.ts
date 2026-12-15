// Camp healing: a wounded soldier by a lit brazier regains hp; far from it, or with a zombie close, it does not.
import { beforeEach, expect, test } from 'vitest';
import { BLD, placeBuilding } from '../buildings/buildings.ts';
import { HEAL } from '../data/camp-heal.ts';
import { dummy, freshGame } from '../dev/test-fixtures.ts';
import { FLOW_F } from '../sim/faction.ts';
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

test('a soldier near a lit brazier heals a share of max hp per second, capped at max', () => {
  const s = wounded(AT + HEAL.r - 1, AT);
  const hp0 = s.hp;
  campHealStep(1);
  expect(s.hp).toBeCloseTo(hp0 + s.def.hp * HEAL.share, 6);
  campHealStep(1e6);
  expect(s.hp).toBe(s.def.hp);
});

test.each(['well', 'cc'] as const)('%s overrides the brazier without stacking and still requires calm', (key) => {
  const s = uSpawn('guardsman', AT + 2, AT);
  const hero = uSpawn('hero', AT + 2, AT);
  s.hp = hero.hp = 1;
  const building = placeBuilding(key, AT + 4, AT);
  campHealStep(1);
  expect(s.hp).toBeCloseTo(1 + s.def.hp * HEAL.share);
  building.done = true;
  campHealStep(1);
  expect(HEAL.core).toBeGreaterThan(HEAL.share);
  expect(s.hp).toBeCloseTo(1 + s.def.hp * (HEAL.share + HEAL.core));
  expect(hero.hp).toBe(1);
  const hp = s.hp;
  dummy(s.x + HEAL.calm - 1, s.z);
  campHealStep(1);
  expect(s.hp).toBe(hp);
});

test('a completed well heals without firelight', () => {
  const s = wounded(AT + HEAL.r * 2, AT);
  placeBuilding('well', s.x + 2, AT, true);
  const hp = s.hp;
  campHealStep(1);
  expect(s.hp - hp).toBeCloseTo(s.def.hp * HEAL.core);
});

test('enemy firelight and the edge of a distant building give no shelter', () => {
  const s = wounded(AT + HEAL.r * 2, AT);
  placeBuilding('brazier', s.x - 2, AT, true, FLOW_F);
  placeBuilding('cc', s.x + HEAL.r + 1, AT, true);
  const hp = s.hp;
  campHealStep(1);
  expect(s.hp).toBe(hp);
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
