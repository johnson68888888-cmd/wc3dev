// data/vitals.ts: every unit kind regenerates; a hero's level-1 regen and mana follow from its attributes; levelling
// grows the stats by the points gained; casting spends mana and an empty pool refuses the cast.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { command } from './commands.ts';
import { HERO_KINDS, HEROES } from './data/hero.ts';
import { SKILL } from './data/skills.ts';
import { UDEF } from './data/units.ts';
import { HERO_ATTRS, PER_POINT, SKILL_MANA, VITAL_BASE, VITALS } from './data/vitals.ts';
import { G } from './game-state.ts';
import { heroUnit } from './hero.ts';
import { runSim, toLevel, withHero } from './test-fixtures.ts';
import { uSpawn } from './units.ts';

test('every unit kind regenerates; heroes have mana, soldiers none', () => {
  for (const [k, v] of Object.entries(VITALS)) {
    expect(v.regen, k).toBeGreaterThan(0);
    expect(UDEF[k as keyof typeof UDEF].regen).toBe(v.regen);
    expect(v.mana > 0, k).toBe(UDEF[k as keyof typeof UDEF].hero === true);
  }
});

test("a hero's level-1 regen and mana are its attribute points × PER_POINT over the base", () => {
  for (const kind of HERO_KINDS) {
    const a = HERO_ATTRS[kind].base;
    const v = VITALS[HEROES[kind].unit];
    expect(v.regen, kind).toBeCloseTo(VITAL_BASE.regen + a.str * PER_POINT.regen, 6);
    expect(v.mana, kind).toBeCloseTo(a.int * PER_POINT.mana, 6);
    expect(v.manaRegen, kind).toBeCloseTo(VITAL_BASE.manaRegen + a.int * PER_POINT.manaRegen, 6);
  }
});

test('every active skill costs mana a level-1 hero can pay; passives cost none', () => {
  for (const [k, d] of Object.entries(SKILL)) {
    const cost = (SKILL_MANA as Record<string, number>)[k];
    if (d.use === 'passive') expect(cost, k).toBeUndefined();
    else expect(cost, k).toBeGreaterThan(0);
  }
  for (const kind of HERO_KINDS)
    for (const k of HEROES[kind].skills) {
      const cost = (SKILL_MANA as Record<string, number>)[k] ?? 0;
      expect(cost, `${kind} ${k}`).toBeLessThanOrEqual(VITALS[HEROES[kind].unit].mana);
    }
});

test('soldiers regain def.regen hp per s; the hero starts full of mana, spends it per cast and regains it', () => {
  const { hero } = withHero();
  const r = uSpawn('ranger', hero.x + 30, hero.z + 30);
  r.hp = 50;
  runSim(4);
  expect(r.hp).toBeCloseTo(50 + 4 * UDEF.ranger.regen, 0);
  expect(G.hero.mp).toBe(hero.def.mana);
  toLevel(2);
  command({ t: 'learn', skill: 'pierce' });
  G.hero.mp = SKILL_MANA.pierce + 1;
  expect(command({ t: 'cast', skill: 'pierce', x: hero.x + 5, z: hero.z })).toBe('');
  expect(G.hero.mp).toBeCloseTo(1, 6);
  G.hero.cd.pierce = 0;
  expect(command({ t: 'cast', skill: 'pierce', x: hero.x + 5, z: hero.z })).toBe('noMana');
  runSim(2);
  expect(G.hero.mp).toBeGreaterThan(1 + 1.5 * (heroUnit()?.def.manaRegen ?? 0));
});

test('levels grow hp, armor, attack speed and mana by the attribute points gained', () => {
  const { hero } = withHero();
  const lv1 = hero.def;
  toLevel(5);
  const d = heroUnit()?.def ?? lv1;
  const g = HERO_ATTRS.watcher.gain;
  expect(d.hp).toBeCloseTo(lv1.hp + 4 * g.str * PER_POINT.hp, 6);
  expect(d.armor).toBeCloseTo((lv1.armor ?? 0) + 4 * g.agi * PER_POINT.armor, 6);
  expect(d.rate).toBeCloseTo(lv1.rate / (1 + 4 * g.agi * PER_POINT.aspd), 6);
  expect(d.mana).toBeCloseTo(lv1.mana + 4 * g.int * PER_POINT.mana, 6);
});

test('DESIGN.md states the attribute numbers', () => {
  const md = readFileSync(new URL('../DESIGN.md', import.meta.url), 'utf8');
  const P = PER_POINT;
  expect(md).toContain(
    `每点力量 +${P.hp} 血、+${P.regen} 生命恢复/秒，每点敏捷 +${P.armor} 护甲、+${P.aspd * 100}% 攻速`,
  );
  expect(md).toContain(`每点智力 +${P.mana} 魔法、+${P.manaRegen} 魔法恢复/秒，主属性每点再 +${P.dmg} 攻击`);
});
