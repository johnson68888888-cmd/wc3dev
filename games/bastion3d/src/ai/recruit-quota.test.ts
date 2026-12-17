// Guard the L4 growth budget against idle production and accidental overdrafts.
import { expect, test } from 'vitest';
import { placeBuilding } from '../buildings/buildings.ts';
import { UDEF } from '../data/units.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { commandArmy } from './commander.ts';
import { playerDeputy } from './control-state.ts';

test('growth funds one idle barracks only from gold above the reserve', () => {
  freshGame();
  expect(command({ t: 'deputy', level: 4, keep: 0 })).toBe('');
  const d = playerDeputy();
  const a = d.army;
  if (!a) throw Error('missing army');
  const b = placeBuilding('barracks', -8, 0, true);
  const price = UDEF.ranger.gold;
  G.wave = 1;
  wallet(HUMAN).gold = d.reserve + price;
  commandArmy(a);
  expect(a.recruit.gold).toBe(price);
  expect(a.city.gold).toBe(0);
  expect(a.hero.gold).toBe(d.reserve);
  wallet(HUMAN).gold--;
  commandArmy(a);
  expect(a.city.gold + a.recruit.gold).toBe(price - 1);
  expect(a.city.gold).toBeGreaterThanOrEqual(0);
  wallet(HUMAN).gold++;
  b.queue.push('ranger');
  commandArmy(a);
  expect(a.recruit.gold).toBeLessThan(price);
});
