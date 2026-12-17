// Roll odds on the same affix generator and verify payment and one-shot flags through commands.
import { rng } from '@wc3dev/core';
import { expect, test } from 'vitest';
import { withHero } from '../dev/test-fixtures.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { backlash } from './backlash.ts';
import { bloodRoll } from './blood.ts';
import type { Gear } from './gear.ts';

const sword = (): Gear => ({ base: 'longsword', q: 3, lv: 7, aff: [{ k: 'dmg', t: 3, v: 5 }] });
test('ten thousand blood rolls stay within two percentage points and add exactly one stat or reach T1', () => {
  withHero('blademaster');
  const r = rng(393);
  const counts = [0, 0, 0];
  for (let i = 0; i < 10000; i++) {
    const g = sword();
    bloodRoll(g, r);
    const n = g.blood === 'temper' ? 0 : g.blood === 'grow' ? 1 : 2;
    counts[n]++;
    expect(g.aff.length).toBe(n ? 2 : 1);
    expect(g.aff.at(-1)?.t).toBe(n ? 3 : 1);
  }
  console.info('Blood 10000', counts);
  for (const [i, n] of [4500, 2500, 3000].entries()) expect(Math.abs(counts[i] - n)).toBeLessThanOrEqual(200);
});
test('pay once and purge only the penalty for three dust', () => {
  withHero('blademaster');
  const g = sword();
  G.hero.items[0] = g;
  G.mats.essence = 2;
  const c = { t: 'blood', slot: 0 } as const;
  expect(command(c)).toBe('');
  expect(command(c)).not.toBe('');
  expect(G.mats.essence).toBe(1);
  g.blood = 'wound';
  expect(backlash('wound')).toBe(1.08);
  g.blood = 'wither';
  expect(backlash('wither')).toBe(0.5);
  const copy = structuredClone(g.aff);
  G.mats.dust = 2;
  expect(command({ ...c, wash: true })).not.toBe('');
  G.mats.dust = 3;
  expect(command({ ...c, wash: true })).toBe('');
  expect(G.mats.dust).toBe(0);
  expect(g.aff).toEqual(copy);
  expect(backlash('wither')).toBe(1);
  expect(command(c)).not.toBe('');
});
