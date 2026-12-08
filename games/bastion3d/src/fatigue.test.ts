// Soldier fatigue: shots tire a soldier (damage falls), rest restores it lazily, saves keep it, the hero is exempt.
import { beforeEach, expect, test } from 'vitest';
import { rollShot, tire, tiredNow } from './combat-stats.ts';
import { FATIGUE } from './data/fatigue.ts';
import { G } from './game-state.ts';
import { loadGame, saveGame } from './save.ts';
import { freshGame, withHero } from './test-fixtures.ts';
import { SOL, uSpawn } from './units.ts';

beforeEach(() => {
  freshGame(true);
  G.night = false;
});

test('damage falls over a long volley, down to 1 - FATIGUE.max at full tiredness', () => {
  const r = uSpawn('ranger', 30, 30);
  const first = rollShot(r).dmg;
  expect(first).toBe(r.def.dmg);
  for (let k = 0; k < 20; k++) tire(r);
  const mid = rollShot(r).dmg;
  expect(mid).toBeLessThan(first);
  for (let k = 0; k < 200; k++) tire(r);
  expect(r.tired).toBe(1);
  expect(rollShot(r).dmg).toBeCloseTo(r.def.dmg * (1 - FATIGUE.max));
});

test('rest restores it lazily from G.time, down to zero', () => {
  const r = uSpawn('ranger', 30, 30);
  for (let k = 0; k < 20; k++) tire(r);
  const t0 = tiredNow(r);
  G.time += 5;
  expect(tiredNow(r)).toBeCloseTo(t0 - 5 * FATIGUE.rest);
  expect(r.tired).toBe(t0);
  G.time += 1000;
  expect(tiredNow(r)).toBe(0);
  expect(rollShot(r).dmg).toBe(r.def.dmg);
});

test('the hero is exempt', () => {
  const { hero } = withHero();
  const d = rollShot(hero).dmg;
  for (let k = 0; k < 100; k++) tire(hero);
  expect(hero.tired).toBe(0);
  expect(rollShot(hero).dmg).toBe(d);
});

test('tired and tiredAt survive a save round trip', () => {
  const r = uSpawn('ranger', 30, 30);
  G.time += 3;
  for (let k = 0; k < 10; k++) tire(r);
  const { id, tired, tiredAt } = r;
  loadGame(structuredClone(saveGame()));
  const b = SOL.find((s) => s.id === id);
  expect([b?.tired, b?.tiredAt]).toEqual([tired, tiredAt]);
  expect(tired).toBeGreaterThan(0);
});
