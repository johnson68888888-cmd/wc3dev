// Dawn previews and sort order use actual gear gain, never the tint alone.
import { expect, test } from 'vitest';
import { withHero } from '../dev/test-fixtures.ts';
import type { Gear } from '../gear/gear.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { advice, betterCount, spares } from './ready-actions.ts';

const blade = (q: number, v: number): Gear => ({ base: 'longsword', lv: 7, q, aff: [{ k: 'dmg', v }] });
test('improvements sort above rarer downgrades and stay safe with jewels and locks', () => {
  withHero('blademaster');
  const a = G.hero.items;
  a[0] = blade(2, 12);
  a[6] = blade(2, 4);
  a[7] = blade(1, 21);
  a[8] = { ...blade(2, 5), keep: true };
  a[9] = { ...blade(2, 6), holes: ['ruby'] };
  expect(spares()).toEqual([6]);
  expect(betterCount()).toBe(1);
  const better = a[7];
  expect(command({ t: 'sortBag', gain: true })).toBe('');
  expect(a[6]).toBe(better);
  expect(spares()).toEqual([9]);
});
test('advice ranks only currently effective affordable upgrades', () => {
  withHero('blademaster');
  G.hero.items[0] = blade(1, 9);
  G.hero.items[2] = { ...blade(3, 3), base: 'helm' };
  G.hero.upgrades.blademaster[0] = 4;
  G.mats.scrap = 8;
  expect(advice()).toBe(2);
  G.mats.scrap = 0;
  expect(advice()).toBe(-1);
});
