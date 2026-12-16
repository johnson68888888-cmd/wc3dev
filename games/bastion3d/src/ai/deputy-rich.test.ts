// Late gold: a city share past ARMY.rich.gold has nothing left to buy, so caps grow and recruiting may draw on it.
import { expect, test } from 'vitest';
import { ARMY } from '../data/army.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { command } from '../sim/commands.ts';
import { playerDeputy } from './control-state.ts';
import { grown, rich } from './deputy-recruit.ts';

test('a rich city share grows the house, tower, sawmill, wall and population caps', () => {
  freshGame();
  expect(command({ t: 'deputy', on: true, level: 4 })).toBe('');
  const a = playerDeputy().army;
  if (!a) throw Error('missing army');
  a.city.gold = ARMY.rich.gold - 1;
  expect(rich()).toBe(false);
  expect(grown(5, 'towers')).toBe(5);
  a.city.gold = ARMY.rich.gold;
  expect(rich()).toBe(true);
  for (const key of ['houses', 'towers', 'saws', 'pop', 'walls'] as const)
    expect(grown(5, key)).toBe(5 + ARMY.rich[key]);
});
