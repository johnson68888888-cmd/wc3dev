// Guard the L4 growth budget against idle production and accidental overdrafts.
import { expect, test } from 'vitest';
import { placeBuilding } from '../buildings/buildings.ts';
import { ARMY } from '../data/army.ts';
import { UDEF } from '../data/units.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { SOL, uSpawn } from '../units/units.ts';
import { commandArmy } from './commander.ts';
import { playerDeputy } from './control-state.ts';
import { recruit } from './deputy-recruit.ts';
import { senseOwn } from './own-view.ts';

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

test('a line of shooters gets its potmen and shields, and a priest only while the altar stands', () => {
  freshGame();
  expect(command({ t: 'deputy', level: 4, keep: 0 })).toBe('');
  const a = playerDeputy().army;
  if (!a) throw Error('missing army');
  const b = placeBuilding('barracks', -8, 0, true);
  G.wave = 1;
  G.popCap[HUMAN] = 60;
  wallet(HUMAN).gold = wallet(HUMAN).wood = 1000;
  for (const s of SOL) s.alive = false;
  for (let k = 0; k < ARMY.company.shooters + 1; k++) uSpawn('ranger', 0, 6);
  const next = () => {
    b.queue.length = 0;
    a.recruit = { gold: 500, wood: 500 };
    senseOwn(0, 0);
    expect(recruit()).toBe(true);
    return b.queue[0];
  };
  expect(next()).toBe('firebearer');
  uSpawn('firebearer', 0, 6);
  expect(next()).toBe('guardsman');
  placeBuilding('altar', 8, 0, true);
  expect(next()).toBe('priest');
});
