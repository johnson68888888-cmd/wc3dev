// Promotion keeps the equipped object and replaces only the sacrificed piece.
import { expect, test } from 'vitest';
import { withHero } from '../dev/test-fixtures.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import type { Gear } from './gear.ts';
import { legendOn } from './legend.ts';
import { candidates } from './promote.ts';

function stage(): Gear {
  withHero();
  const g: Gear = {
    base: 'mail',
    q: 2,
    lv: 10,
    aff: [
      { k: 'hp', t: 4, v: 25 },
      { k: 'armor', t: 4, v: 1 },
      { k: 'agi', t: 4, v: 3 },
    ],
  };
  G.hero.items[3] = g;
  G.mats.essence = 4;
  return g;
}
test('promotion costs, floors and effects on the same equipped base', () => {
  const g = stage();
  const c = { t: 'promote', slot: 3 } as const;
  expect(command(c)).toBe('');
  expect(G.mats.essence).toBe(3);
  expect(g.aff.length).toBe(4);
  expect(g.aff.every((a) => a.t && a.t <= 3)).toBe(true);
  expect(command({ ...c, legend: 'corpse' })).toBeTruthy();
  expect(command({ ...c, legend: 'cloak' })).toBe('');
  expect(G.mats.essence).toBe(0);
  expect(g.aff.every((a) => a.t && a.t <= 2)).toBe(true);
  expect(legendOn('cloak')).toBe(true);
  expect(new Set(candidates({ ...g, base: 'bow' })).size).toBe(3);
});
test('locked or special offerings cannot be consumed, and an imprint needs confirmation', () => {
  const g = stage();
  g.q = 3;
  const other: Gear = { base: 'ring', q: 4, lv: 6, aff: [], leg: 'corpse' };
  G.hero.items[6] = other;
  const c = { t: 'promote', slot: 3, sacrifice: 6, legend: 'corpse', confirmed: true } as const;
  expect(command({ ...c, confirmed: false })).toBeTruthy();
  for (const flags of [{ art: true }, { grow: 0 }, { ate: [] }, { keep: true }]) {
    G.hero.items[6] = { ...other, ...flags };
    expect(command(c)).toBeTruthy();
    expect(G.mats.essence).toBe(4);
  }
  G.hero.items[6] = other;
  expect(command(c)).toBe('');
  expect(G.hero.items[6]).toBeNull();
  expect(legendOn('corpse')).toBe(true);
  expect(G.mats.essence).toBe(1);
});
