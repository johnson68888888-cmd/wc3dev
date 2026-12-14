// DESIGN.md's hero attribute, weather, world rule and achievement sections match their data tables.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { ACHIEVEMENTS } from './data/achievements.ts';
import { HERO_KINDS, HEROES } from './data/hero.ts';
import { DEFAULT_RULES, RULE_OPTIONS, RULE_PRESETS, type RuleKey } from './data/rules.ts';
import { SKILL } from './data/skills.ts';
import { UDEF } from './data/units.ts';
import { ATTR_NAME, HERO_ATTRS, SKILL_MANA, VITALS } from './data/vitals.ts';
import { COLD, WEATHER_SIM } from './data/weather-sim.ts';

const md = readFileSync(new URL('../DESIGN.md', import.meta.url), 'utf8');

/** Body rows of the first table under the heading that starts with `## heading`. */
function table(heading: string): string[][] {
  const sec = md.split(`\n## ${heading}`)[1]?.split('\n## ')[0] ?? '';
  return sec
    .split('\n')
    .filter((l) => l.startsWith('|'))
    .slice(2)
    .map((l) =>
      l
        .split('|')
        .slice(1, -1)
        .map((c) => c.trim()),
    );
}

const triple = (r: Readonly<Record<'str' | 'agi' | 'int', number>>): string => `${r.str} / ${r.agi} / ${r.int}`;

test('DESIGN.md hero attribute table, soldier regen and skill mana match data/vitals.ts', () => {
  const rows = table('英雄属性');
  expect(rows.length).toBe(HERO_KINDS.length);
  for (const [i, k] of HERO_KINDS.entries()) {
    const a = HERO_ATTRS[k];
    const u = HEROES[k].unit;
    const v = VITALS[u];
    expect(rows[i]).toEqual([
      UDEF[u].name,
      ATTR_NAME[a.primary],
      triple(a.base),
      triple(a.gain),
      `${v.mana}`,
      `${v.manaRegen}`,
      `${v.regen}`,
    ]);
  }
  const heroUnits = new Set<string>(HERO_KINDS.map((k) => HEROES[k].unit));
  const soldiers = Object.entries(VITALS).filter(([k]) => !heroUnits.has(k));
  const regen = soldiers.map(([k, v]) => `${UDEF[k as keyof typeof UDEF].name} ${v.regen}`);
  expect(md).toContain(`士兵每秒恢复生命：${regen.join('、')}。`);
  const mana = Object.entries(SKILL_MANA).map(([k, m]) => `${SKILL[k as keyof typeof SKILL].name} ${m}`);
  expect(md).toContain(`主动技能每次消耗魔法：${mana.join('、')}。`);
});

test('DESIGN.md weather table matches WEATHER_SIM and COLD', () => {
  const x = (n: number): string => `×${n}`;
  const names = { rain: '雨', snow: '雪', fog: '雾' } as const;
  expect(table('天气与火')).toEqual(
    (['rain', 'snow', 'fog'] as const).map((w) => {
      const W = WEATHER_SIM[w];
      return [names[w], x(W.zSpd), x(W.sight), x(W.zSee), x(W.fireSpread), x(W.fireBurn), x(W.fireHeat)];
    }),
  );
  for (const W of Object.values(WEATHER_SIM)) expect(W.sSpd).toBe(1); // DESIGN.md: 士兵移速不受天气影响
  expect(md).toContain(`没着火的僵尸移速 ×${COLD.zSpd}`);
});

test('DESIGN.md world rule table and presets match data/rules.ts', () => {
  const rows = table('世界规则');
  const keys = Object.keys(DEFAULT_RULES) as RuleKey[];
  expect(rows.length).toBe(keys.length);
  for (const [i, k] of keys.entries()) {
    const opts: readonly { v: unknown; label: string }[] = RULE_OPTIONS[k];
    expect(rows[i][1]).toBe(opts.find((o) => o.v === DEFAULT_RULES[k])?.label);
    expect(rows[i][2]).toBe(opts.map((o) => o.label).join(' / '));
  }
  for (const p of RULE_PRESETS) expect(md).toContain(p.name);
});

test('DESIGN.md achievement table matches ACHIEVEMENTS', () => {
  expect(table('成就')).toEqual(ACHIEVEMENTS.map((a) => [a.name, a.desc]));
});
