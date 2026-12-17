// Hero command card: after the learn button come the learned actives (cast buttons), then the learned passives, shown
// with their level and doing nothing when clicked; unlearned skills are left out.
import { expect, test, vi } from 'vitest';
import { withHero } from '../dev/test-fixtures.ts';
import { G } from '../sim/game-state.ts';
import { heroCmds } from './hero-card.ts';

vi.hoisted(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {} }));
  vi.stubGlobal('location', { hash: '', search: '' });
});
const sel = vi.hoisted(() => ({ hero: undefined as { x: number; z: number } | undefined }));
vi.mock('./hero-actions.ts', () => ({ selHero: () => sel.hero, toggleLearnMenu: () => {}, castSkill: () => {} }));

test('learned passives follow the cast buttons; unlearned skills are absent', () => {
  withHero();
  G.hero.skills.pierce = 1;
  G.hero.skills.aura = 2;
  const cmds = heroCmds();
  expect(cmds.map((c) => [c.act, c.data?.['data-skill']])).toEqual([
    ['learnMenu', undefined],
    ['cast', 'pierce'],
    ['passive', 'aura'],
  ]);
  const aura = cmds[2];
  expect(aura.name).toContain('2');
  expect(aura.tip).toMatch(/^被动 · 2 级：/);
  expect(aura.disabled).toBeFalsy();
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
