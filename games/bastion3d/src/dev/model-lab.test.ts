// Validate the catalogue used by both direct links and the camera controls.
import { expect, test } from 'vitest';
import { BLD } from '../buildings/buildings.ts';
import { garrisonPerch } from '../data/garrison-slots.ts';
import { EXHIBITS } from '../data/model-lab.ts';
import { placeExhibits } from './model-lab-fixture.ts';
import { freshGame } from './test-fixtures.ts';

test('the lab can address each model by name and has a usable orbit frame', () => {
  expect(new Set(EXHIBITS.map((a) => a.name)).size).toBe(EXHIBITS.length);
  expect(EXHIBITS.filter((a) => 'overview' in a && a.overview === 'duel')).toHaveLength(1);
  const slots = new Set<string>();
  for (const a of EXHIBITS) {
    expect([a.x, a.z, ...a.frame].every(Number.isFinite)).toBe(true);
    expect(a.frame[0]).toBeGreaterThan(1);
    expect(a.frame[3]).toBeGreaterThan(0);
    expect(a.frame[3]).toBeLessThan(Math.PI / 2);
    if ('overview' in a) continue;
    const key = [a.x, a.z].join('/');
    expect(slots.has(key), a.name).toBe(false);
    slots.add(key);
  }
});

test('city comparison reuses the snapped starting HQ and has distinct posts for every level', () => {
  freshGame();
  placeExhibits();
  const cities = BLD.filter((b) => b.def.key === 'cc').sort((a, b) => a.x - b.x);
  expect(cities.map((b) => b.lv)).toEqual([1, 2, 3]);
  let guards: ReturnType<typeof garrisonPerch>[] = [];
  for (const b of cities) {
    const slots = Array.from({ length: b.st.garrison ?? 0 }, (_, i) => garrisonPerch('cc', i, b.lv));
    expect(slots.slice(0, guards.length)).toEqual(guards);
    guards = slots;
    expect(new Set(slots.map((p) => [p.x, p.y, p.z].join('/'))).size).toBe(2 + 2 * b.lv);
  }
});
