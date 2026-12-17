// Hero skills stay in hotkey order, including passives and locked skills.
import { expect, test, vi } from 'vitest';
import { HEROES } from '../data/hero.ts';
import { withHero } from '../dev/test-fixtures.ts';
import { G } from '../sim/game-state.ts';
import type { CardCmd } from './card-cmd.ts';
import { heroCmds } from './hero-card.ts';
import { skillHotkey } from './hotkeys.ts';

vi.hoisted(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {} }));
  vi.stubGlobal('location', { hash: '', search: '' });
});
const sel = vi.hoisted(() => ({ hero: undefined as { x: number; z: number } | undefined }));
vi.mock('./hero-actions.ts', () => ({ selHero: () => sel.hero, castSkill: () => {} }));

function skills(): CardCmd[] {
  const buttons = heroCmds().filter((c): c is CardCmd => c !== null && !('tier' in c));
  return [...buttons.slice(1), buttons[0]];
}

test('passive and locked skills retain their places and full names', () => {
  withHero();
  G.hero.skills.pierce = 1;
  G.hero.skills.aura = 2;
  const cmds = skills();
  expect(cmds.map((c) => c.act)).toEqual(['cast', 'locked', 'passive', 'locked', 'locked']);
  expect(cmds[1].disabled).toBe(true);
  expect(cmds[1].need).toContain('学习');
  expect(cmds[2].name).toBe('守夜光环');
  expect(cmds[2].rank?.level).toBe(2);
  expect(cmds[2].detail?.sub?.text).toContain('被动');
});

test('the same five slots have the same hotkeys before and after learning', () => {
  withHero();
  const slots = () => skills().map((c) => [c.icon, c.key]);
  G.hero.skills.flare = 1;
  G.hero.skills.dawn = 1;
  const expected = ['pierce', 'flare', 'aura', 'instinct', 'dawn'].map((k, i) => [k, skillHotkey(i)]);
  expect(slots()).toEqual(expected);
  G.hero.skills.pierce = 1;
  G.hero.skills.instinct = 1;
  expect(slots()).toEqual(expected);
});

test('a cooling cast button keeps its name and sweeps; short of mana reads as its own state', () => {
  const { hero } = withHero();
  sel.hero = hero;
  G.hero.skills.pierce = 1;
  G.hero.cd.pierce = 3;
  const cool = skills()[0];
  expect(cool.name).toBe('穿刺箭');
  expect(cool.sweep?.left).toBe(3);
  expect(cool.sweep?.total).toBeGreaterThanOrEqual(3);
  expect([cool.disabled, cool.state]).toEqual([true, 'cd']);
  G.hero.cd.pierce = 0;
  G.hero.mp = 0;
  const dry = skills()[0];
  expect([dry.sweep, dry.disabled, dry.state]).toEqual([undefined, true, 'mana']);
  sel.hero = undefined;
});

test.each(Object.values(HEROES))('$unit reserves two future slots and offers four separate talent tiers', (def) => {
  withHero(def.unit);
  const cmds = heroCmds();
  expect(cmds).toHaveLength(11);
  expect(cmds[0]).toMatchObject({ icon: def.ult, key: skillHotkey(4) });
  expect(cmds[0]).not.toHaveProperty('upgrade');
  expect(cmds.slice(1, 3)).toEqual([null, null]);
  for (const [i, key] of def.skills.slice(0, 4).entries()) {
    expect(cmds[3 + i]).toMatchObject({ icon: key, upgrade: key, key: skillHotkey(i) });
  }
  expect(cmds.slice(7)).toEqual(def.talents.map((_, tier) => ({ tier })));
  G.hero.skills[def.skills[0]] = 1;
  expect(skills().every((c) => !c.upgrade)).toBe(true);
});
