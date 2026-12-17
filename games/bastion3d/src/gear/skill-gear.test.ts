// Skill affixes: orange weapons and trinkets always roll one of the hero's skills, purple ones sometimes (losing a
// random affix for it), other slots never; the value scales by tier; worn ones add only once the skill is learnt.
import { rng } from '@wc3dev/core';
import { expect, test } from 'vitest';
import { GEAR } from '../data/affixes.ts';
import { HEROES } from '../data/hero.ts';
import { Q, QUALITY } from '../data/quality.ts';
import { SKILL_AFFIX } from '../data/skill-affixes.ts';
import { SKILL_KEYS } from '../data/skills.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { G } from '../sim/game-state.ts';
import { type Gear, rollGear } from './gear.ts';
import { skillAffixValue, skillGear } from './skill-gear.ts';

/** An orange piece always has a skill affix of the hero kind; a purple one with it gives up a random affix. */
function checkSkill(g: Gear, q: number): void {
  if (q === Q.orange) expect(g.sk).toBeDefined();
  if (g.sk) expect(HEROES[G.hero.kind].skills).toContain(g.sk.k);
  if (q === Q.purple && !g.curse) expect(g.aff.length).toBe(1 + QUALITY[q].affixes - (g.sk ? 1 : 0));
}

const weaponish = (g: Gear): boolean => ['weapon', 'trinket'].includes(GEAR[g.base].slot);

test('orange weapons and trinkets always carry a skill affix of the hero kind, purple ones sometimes', () => {
  freshGame();
  const r = rng(11);
  let purple = 0;
  let withSkill = 0;
  for (let i = 0; i < 400; i++) {
    const q = i % 2 ? Q.orange : Q.purple;
    const g = rollGear(q, 8, r);
    if (!weaponish(g)) {
      expect(g.sk).toBeUndefined();
      continue;
    }
    checkSkill(g, q);
    if (q === Q.purple && !g.curse) {
      purple++;
      if (g.sk) withSkill++;
    }
  }
  expect(withSkill / purple).toBeGreaterThan(0.1);
  expect(withSkill / purple).toBeLessThan(0.45);
});

test('skill affix values: T3 near the table value, better tiers more, on their step with their sign', () => {
  for (const k of SKILL_KEYS) {
    const a = SKILL_AFFIX[k];
    const t3 = skillAffixValue(k, 3, 0.5);
    expect(Math.abs(t3 - a.v)).toBeLessThanOrEqual(a.step + 1e-9);
    expect(Math.abs(skillAffixValue(k, 1, 0.5))).toBeGreaterThanOrEqual(Math.abs(t3));
    expect(Math.abs(skillAffixValue(k, 5, 0.5))).toBeLessThanOrEqual(Math.abs(t3));
    expect(Math.sign(skillAffixValue(k, 5, 0))).toBe(Math.sign(a.v));
  }
});

test('a worn skill affix adds to its skill only once the skill is learnt', () => {
  freshGame();
  G.hero.items.fill(null);
  G.hero.items[0] = { base: 'bow', q: Q.orange, lv: 8, aff: [], sk: { k: 'pierce', v: 0.15, t: 3 } };
  G.hero.skills.pierce = 0;
  expect(skillGear('pierce')).toBe(0);
  G.hero.skills.pierce = 1;
  expect(skillGear('pierce')).toBeCloseTo(0.15);
  expect(skillGear('flare')).toBe(0);
  G.hero.items.fill(null);
  G.hero.skills.pierce = 0;
});
