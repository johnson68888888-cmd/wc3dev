// Gear rolls: affix values follow item level and tier, tiers follow quality and level; affix counts and pools per
// quality and kind; carried gear adds its stats to the hero, crit and evasion stay under their caps.
import { rng } from '@wc3dev/core';
import { expect, test } from 'vitest';
import { AFFIX, AFFIX_KEYS, AFFIX_ROLL, AFFIX_TIERS, GEAR, SLOT_POOL, STAT_CAP } from '../data/affixes.ts';
import { Q, QUALITY } from '../data/quality.ts';
import { UDEF } from '../data/units.ts';
import { PER_POINT } from '../data/vitals.ts';
import { heroDef } from '../heroes/hero.ts';
import { heroAttrs, heroPrimary } from '../heroes/hero-attrs.ts';
import { G } from '../sim/game-state.ts';
import { affixValue, bestTier, rollTier } from './affix-roll.ts';
import { type Gear, gearStats, rollGear } from './gear.ts';

test('affix value: base × item-level factor × the tier range, on its step', () => {
  const r = AFFIX_ROLL;
  for (const k of AFFIX_KEYS) {
    const a = AFFIX[k];
    AFFIX_TIERS.forEach((T, i) => {
      for (const lv of [1, 5, 10]) {
        const f = a.base * (r.lvBase + r.lvStep * lv);
        for (const roll of [0, 0.5, 0.999]) {
          const v = affixValue(k, lv, i + 1, roll);
          expect(v).toBeGreaterThanOrEqual(Math.min(a.step, f * T.lo) - a.step / 2);
          expect(v).toBeLessThanOrEqual(Math.max(a.step, f * T.hi) + a.step / 2);
          expect(Math.abs(v / a.step - Math.round(v / a.step))).toBeLessThan(1e-6);
        }
      }
    });
  }
  expect(affixValue('hp', 10, 3, 0.5) / affixValue('hp', 1, 3, 0.5)).toBeCloseTo(
    (r.lvBase + 10 * r.lvStep) / (r.lvBase + r.lvStep),
    1,
  );
});

test('affix tiers: a quality never rolls below its worst tier, a level never above its best; main one better', () => {
  for (let q = 0; q < QUALITY.length; q++)
    for (const lv of [1, 3, 5, 8, 10]) {
      const best = bestTier(lv);
      expect(AFFIX_TIERS[best - 1]?.lv).toBeLessThanOrEqual(lv);
      for (let i = 0; i < 40; i++) {
        const t = rollTier(q, lv, rng(q * 100 + lv * 7 + i));
        expect(t).toBeGreaterThanOrEqual(best);
        expect(t).toBeLessThanOrEqual(Math.max(best, QUALITY[q].tier));
        expect(rollTier(q, lv, rng(i), 1)).toBeGreaterThanOrEqual(best);
      }
    }
  expect(bestTier(10)).toBe(1);
  expect(bestTier(1)).toBe(AFFIX_TIERS.length - 1);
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
    const swapped = g.sk && q === Q.purple ? 1 : 0; // a purple skill affix takes one random affix's place
    expect(extra.length).toBe(Math.min(QUALITY[q].affixes, room) - swapped);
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

test('attribute affixes add points; main-attribute points go to the primary and grow its stats', () => {
  G.hero.items.fill(null);
  G.hero.level = 1;
  G.hero.talents.fill(-1);
  const p = heroPrimary();
  const before = heroAttrs();
  const d0 = heroDef();
  G.hero.items[0] = gear([
    { k: 'str', v: 10 },
    { k: 'main', v: 4 },
  ]);
  const now = heroAttrs();
  expect(now.str - before.str).toBe(10 + (p === 'str' ? 4 : 0));
  expect(now[p] - before[p]).toBe(p === 'str' ? 14 : 4);
  const d = heroDef();
  expect(d.hp - d0.hp).toBeCloseTo((now.str - before.str) * PER_POINT.hp);
  expect(d.dmg - d0.dmg).toBeCloseTo((now[p] - before[p]) * PER_POINT.dmg);
  G.hero.items.fill(null);
});
