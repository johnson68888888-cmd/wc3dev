// Skill bar tooltips: the live cooldown and damage follow talents and the heroPower decree as the sim casts them.
import { beforeEach, expect, test } from 'vitest';
import { BOON_VAL } from '../data/boons.ts';
import { SKILL, SKILL_KEYS } from '../data/skills.ts';
import { freshGame, withHero } from '../dev/test-fixtures.ts';
import { cdOf } from '../heroes/hero-skills.ts';
import { G } from '../sim/game-state.ts';
import { skillDmgNow, skillLive } from './skill-live.ts';

beforeEach(() => freshGame(true));

test('the preview starts at rank one and the learned skill shows its actual rank', () => {
  withHero();
  expect(skillLive('pierce').rows?.[0].v).toBe(String(SKILL.pierce.dmg[0]));
  G.hero.skills.pierce = 2;
  expect(skillLive('pierce').sub?.text).toContain(`冷却 ${SKILL.pierce.cd[1]} 秒`);
  expect(skillLive('pierce').rows?.[0].v).toBe(String(SKILL.pierce.dmg[1]));
});

test('the heroPower decree cuts the cooldown and raises the damage; cleave keeps its share', () => {
  withHero();
  G.hero.skills.pierce = 1;
  G.boons.heroPower = 1;
  expect(cdOf('pierce', 1)).toBeCloseTo(SKILL.pierce.cd[0] * BOON_VAL.heroPower.cdMul);
  expect(skillDmgNow('pierce', 1)).toBeCloseTo(SKILL.pierce.dmg[0] * (1 + BOON_VAL.heroPower.dmgMul));
  expect(skillDmgNow('cleave', 1)).toBe(SKILL.cleave.pct[0]);
});

test('every skill has a first-rank preview with a stat and no invalid numbers', () => {
  withHero();
  for (const key of SKILL_KEYS) {
    const detail = skillLive(key);
    expect(detail.rows?.length, key).toBeGreaterThan(0);
    expect(JSON.stringify(detail), key).not.toMatch(/undefined|NaN/);
  }
});
