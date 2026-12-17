// Hero skills stay in hotkey order, including passives and locked skills.
import { expect, test, vi } from 'vitest';
import { withHero } from '../dev/test-fixtures.ts';
import { G } from '../sim/game-state.ts';
import { heroCmds } from './hero-card.ts';
import { skillHotkey } from './hotkeys.ts';

vi.hoisted(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {} }));
  vi.stubGlobal('location', { hash: '', search: '' });
});
const sel = vi.hoisted(() => ({ hero: undefined as { x: number; z: number } | undefined }));
vi.mock('./hero-actions.ts', () => ({ selHero: () => sel.hero, toggleLearnMenu: () => {}, castSkill: () => {} }));

test('passive and locked skills retain their places and full names', () => {
  withHero();
  G.hero.skills.pierce = 1;
  G.hero.skills.aura = 2;
  const cmds = heroCmds();
  expect(cmds.map((c) => c.act)).toEqual(['learnMenu', 'cast', 'locked', 'passive', 'locked', 'locked']);
  expect(cmds[2].disabled).toBe(true);
  expect(cmds[2].need).toContain('学习');
  expect(cmds[3].name).toBe('守夜光环');
  expect(cmds[3].rank?.level).toBe(2);
  expect(cmds[3].detail?.sub?.text).toContain('被动');
});

test('the same five slots have the same hotkeys before and after learning', () => {
  withHero();
  const slots = () =>
    heroCmds()
      .slice(1)
      .map((c) => [c.icon, c.key]);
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
  const cool = heroCmds()[1];
  expect(cool.name).toBe('穿刺箭');
  expect(cool.sweep?.left).toBe(3);
  expect(cool.sweep?.total).toBeGreaterThanOrEqual(3);
  expect([cool.disabled, cool.state]).toEqual([true, 'cd']);
  G.hero.cd.pierce = 0;
  G.hero.mp = 0;
  const dry = heroCmds()[1];
  expect([dry.sweep, dry.disabled, dry.state]).toEqual([undefined, true, 'mana']);
  sel.hero = undefined;
});
