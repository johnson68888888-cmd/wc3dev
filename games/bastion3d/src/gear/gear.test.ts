// Gear rolls: affix values follow item level, quality and spread; affix counts and pools per quality and kind;
// carried gear adds its stats to the hero, crit and evasion stay under their caps.
import { rng } from '@wc3dev/core';
import { expect, test } from 'vitest';
import { AFFIX, AFFIX_KEYS, AFFIX_ROLL, GEAR, SLOT_POOL, STAT_CAP } from '../data/affixes.ts';
import { QUALITY } from '../data/quality.ts';
import { UDEF } from '../data/units.ts';
import { heroDef } from '../heroes/hero.ts';
import { G } from '../sim/game-state.ts';
import { affixValue, type Gear, gearStats, rollGear } from './gear.ts';

test('affix value: base × item-level factor × quality mult, within the spread, on its step', () => {
  const r = AFFIX_ROLL;
  for (const k of AFFIX_KEYS) {
    const a = AFFIX[k];
    for (let q = 0; q < QUALITY.length; q++)
      for (const lv of [1, 5, 10]) {
        const mid = a.base * (r.lvBase + r.lvStep * lv) * QUALITY[q].mult;
        for (const roll of [0, 0.5, 0.999]) {
          const v = affixValue(k, lv, q, roll);
          expect(v).toBeGreaterThanOrEqual(Math.min(a.step, mid * (1 - r.spread)) - a.step / 2);
          expect(v).toBeLessThanOrEqual(Math.max(a.step, mid * (1 + r.spread)) + a.step / 2);
          expect(Math.abs(v / a.step - Math.round(v / a.step))).toBeLessThan(1e-6);
        }
      }
  }
  expect(affixValue('hp', 10, 0, 0.5) / affixValue('hp', 1, 0, 0.5)).toBeCloseTo(
    (r.lvBase + 10 * r.lvStep) / (r.lvBase + r.lvStep),
    1,
  );
});

test('rolled gear: main affix from its base, then distinct affixes from its slot, as many as the quality gives', () => {
  const r = rng(7);
  for (let i = 0; i < 400; i++) {
    const q = i % QUALITY.length;
    const g = rollGear(q, 1 + (i % 10), r);
    const base = GEAR[g.base];
    const pool: readonly string[] = SLOT_POOL[base.slot];
    expect(base.main).toContain(g.aff[0]?.k);
    const extra = g.aff.slice(1).map((a) => a.k);
    expect(extra.every((k) => pool.includes(k))).toBe(true);
    expect(new Set(g.aff.map((a) => a.k)).size).toBe(g.aff.length);
    const room = pool.filter((k) => k !== g.aff[0]?.k).length;
    expect(extra.length).toBe(Math.min(QUALITY[q].affixes, room));
  }
});

const gear = (aff: Gear['aff'], base: Gear['base'] = 'ring'): Gear => ({ base, q: 3, lv: 10, aff });

test('gear stats: additive affixes add, attack speed cuts the seconds per shot', () => {
  const s = gearStats(
    gear([
      { k: 'dmg', v: 5 },
      { k: 'rate', v: 0.1 },
      { k: 'critMul', v: 0.4 },
    ]),
  );
  expect(s.dmg).toBe(5);
  expect(s.rate).toBeCloseTo(0.9);
  expect(s.critMul).toBe(0.4);
});

test('carried gear adds to the hero; crit and evasion stop at their caps', () => {
  G.hero.items.fill(null);
  G.hero.level = 1;
  G.hero.talents.fill(-1);
  G.hero.items[0] = gear([
    { k: 'hp', v: 100 },
    { k: 'rate', v: 0.2 },
    { k: 'critMul', v: 0.5 },
  ]);
  const d = heroDef();
  expect(d.hp).toBe(UDEF.hero.hp + 100);
  expect(d.rate).toBeCloseTo(UDEF.hero.rate * 0.8);
  expect(d.critMul).toBe((UDEF.hero.critMul ?? 1) + 0.5);
  for (let i = 1; i < 6; i++)
    G.hero.items[i] = gear([
      { k: 'crit', v: 0.3 },
      { k: 'evade', v: 0.3 },
    ]);
  expect(heroDef().crit).toBe(STAT_CAP.crit);
  expect(heroDef().evade).toBe(STAT_CAP.evade);
  G.hero.items.fill(null);
});
