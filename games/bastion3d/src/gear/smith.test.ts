// Confirm the full price, locked-in attribute and level through the command dispatcher.
import { expect, test } from 'vitest';
import { JEWELS } from '../data/forge.ts';
import { BAG0, POT0 } from '../data/hero.ts';
import { withHero } from '../dev/test-fixtures.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import type { Gear } from './gear.ts';

test.each(['str', 'agi', 'int'])('a chip sets %s on the new ring', (key) => {
  withHero();
  const color = ['str', 'agi', 'int'].indexOf(key);
  const chip = JEWELS[color][0];
  G.hero.level = color ? 11 : 2;
  G.mats[chip] = 1;
  G.mats.scrap = 14;
  expect(command({ t: 'smith', plan: 'ring', color })).toBe('');
  expect(G.mats.scrap).toBe(0);
  expect(G.mats[chip]).toBe(0);
  const g = G.hero.items[BAG0] as Gear;
  expect(g.base).toBe('ring');
  expect(g.q).toBe(2);
  expect(g.lv).toBe(color ? 10 : 2);
  expect(g.aff[0].k).toBe(key);
  expect(g.aff[0].t).toBeLessThanOrEqual(3);
  expect(new Set(g.aff.map((a) => a.k)).size).toBe(3);
});
test('a full backpack does not take payment', () => {
  withHero();
  G.mats.rubyChip = 1;
  G.mats.scrap = 20;
  G.hero.items.fill({ base: 'ring', q: 2, lv: 1, aff: [] }, BAG0, POT0);
  expect(command({ t: 'smith', plan: 'bow', color: 0 })).toBe('bagFull');
  expect(G.mats.rubyChip).toBe(1);
  expect(G.mats.scrap).toBe(20);
});
