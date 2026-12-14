// @vitest-environment happy-dom
// Top decree bar: hidden before the first pick, one badge per decree with ×n stacks, totals from the sim's helpers.
import { h, render } from 'preact';
import { beforeEach, expect, test } from 'vitest';
import { BOON_KEYS, BOON_VAL } from '../data/boons.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { goldBountyGold, heroPowerCdMul } from '../meta/tech-bonuses.ts';
import { G } from '../sim/game-state.ts';
import { DecreeBar } from './decree-bar.tsx';
import { decreeTotal } from './decree-totals.ts';
import { pctOf } from './format.ts';

beforeEach(() => freshGame(true));

const show = (): HTMLElement => {
  const root = document.createElement('div');
  render(h(DecreeBar, {}), root);
  return root;
};

test('nothing shows before the first decree, then one badge per decree with its stacks', () => {
  expect(show().childElementCount).toBe(0);
  G.boons.vampArmy = 2;
  G.boons.goldBounty = 1;
  const root = show();
  const badges = [...root.querySelectorAll('[data-decree]')].map((e) => e.getAttribute('data-decree'));
  expect(badges).toEqual(
    ['vampArmy', 'goldBounty'].sort((a, b) => BOON_KEYS.indexOf(a as never) - BOON_KEYS.indexOf(b as never)),
  );
  expect(root.querySelector('[data-decree="vampArmy"] .stk')?.textContent).toBe('×2');
  expect(root.querySelector('[data-decree="goldBounty"] .stk')).toBeNull();
});

test('every decree has a total and a scope; the totals use the values the sim uses', () => {
  for (const k of BOON_KEYS) {
    G.boons[k] = 1;
    const t = decreeTotal(k);
    expect(t.rows.length, k).toBeGreaterThan(0);
    expect(t.scope, k).not.toBe('');
  }
  G.boons.heroPower = 2;
  const hp = decreeTotal('heroPower').rows;
  expect(hp[0].v).toBe(`-${pctOf(1 - heroPowerCdMul())}`);
  expect(hp[1].v).toBe(`+${pctOf(BOON_VAL.heroPower.dmgMul * 2)}`);
  expect(decreeTotal('goldBounty').rows[0].v).toBe(`+${goldBountyGold()} 金币`);
});
