// Night aim: at night a soldier outside every light shoots at NIGHT_AIM.dark ×; day, lit ground and the hero are
// untouched.
import { beforeEach, expect, test } from 'vitest';
import { BLD, placeBuilding } from './buildings.ts';
import { rollShot } from './combat-stats.ts';
import { NIGHT_AIM } from './data/night-aim.ts';
import { G } from './game-state.ts';
import { cellIdx, gFire } from './grid.ts';
import { SR } from './sim-rng.ts';
import { freshGame, withHero } from './test-fixtures.ts';
import { uSpawn } from './units.ts';

const AT = 30;

beforeEach(() => {
  freshGame(true);
  for (const b of BLD) b.alive = false;
  gFire.fill(0);
  G.night = true;
});

test('day shots are unchanged; a night shot in the dark is cut by NIGHT_AIM.dark without drawing from the RNG', () => {
  const r = uSpawn('ranger', AT, AT);
  G.night = false;
  expect(rollShot(r).dmg).toBe(r.def.dmg);
  G.night = true;
  const before = JSON.stringify(SR);
  expect(rollShot(r).dmg).toBeCloseTo(r.def.dmg * NIGHT_AIM.dark);
  expect(JSON.stringify(SR)).toBe(before);
});

test('near a lit brazier or a fire a night shot is unchanged', () => {
  const r = uSpawn('ranger', AT, AT);
  placeBuilding('brazier', AT + 2, AT, true);
  expect(rollShot(r).dmg).toBe(r.def.dmg);
  for (const b of BLD) b.alive = false;
  expect(rollShot(r).dmg).toBeCloseTo(r.def.dmg * NIGHT_AIM.dark);
  gFire[cellIdx(AT, AT)] = 100;
  expect(rollShot(r).dmg).toBe(r.def.dmg);
});

test('the hero is exempt in the dark', () => {
  const { hero } = withHero();
  hero.x = hero.z = AT;
  expect(rollShot(hero).dmg).toBeGreaterThanOrEqual(hero.def.dmg);
});
