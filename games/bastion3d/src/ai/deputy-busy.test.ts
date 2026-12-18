// Full delegation starts up to DEPUTY.acts different actions per think: repairs no longer starve recruiting, a thin
// army may draw on the city share, and wood or the shop are not forgotten.

import { expect, test } from 'vitest';
import { BLD, placeBuilding } from '../buildings/buildings.ts';
import { researching } from '../buildings/research-state.ts';
import { CITY, CITY_ECON } from '../data/ai.ts';
import { ARMY } from '../data/army.ts';
import { UDEF } from '../data/units.ts';
import { UPG } from '../data/upgrades.ts';
import { completeStudy, freshGame, standingArmy } from '../dev/test-fixtures.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { think } from './brain.ts';
import { commandArmy } from './commander.ts';
import { playerDeputy } from './control-state.ts';
import { DEPUTY_BRAIN } from './deputy.ts';

function start(style: 'balanced' | 'turtle' = 'balanced') {
  freshGame(true);
  expect(command({ t: 'deputy', level: 4, style })).toBe('');
  const a = playerDeputy().army;
  if (!a) throw Error('missing army');
  return a;
}

function decide() {
  expect(DEPUTY_BRAIN.sense()).toBe(true);
  think(DEPUTY_BRAIN);
}

const keys = (from: number) => BLD.slice(from).map((b) => b.def.key);

test('a thin army recruits from the city share while its own purse is short', () => {
  const a = start('turtle');
  const b = placeBuilding('barracks', -8, -8, true);
  placeBuilding('tower', 8, 8, true);
  wallet(HUMAN).wood = 0;
  commandArmy(a);
  a.recruit.gold = UDEF.ranger.gold - 1;
  a.city.gold = Math.min(a.city.gold, ARMY.rich.gold - 1); // a rich city would lend to recruiting
  const city = a.city.gold;
  decide();
  expect(b.queue).toEqual(['ranger']);
  expect(a.recruit.gold).toBe(UDEF.ranger.gold - 1);
  expect(a.city.gold).toBe(city - UDEF.ranger.gold);
  standingArmy();
  decide();
  expect(b.queue).toEqual(['ranger']);
});

test('wave repairs come first but leave room in the same think for a tower upgrade, then research', () => {
  const a = start();
  placeBuilding('wall', 7, -7, true);
  const tower = placeBuilding('tower', 8, 8, true);
  placeBuilding('saw', 14, -6, true);
  G.income[HUMAN].wood = ARMY.wood;
  G.dawnAt = G.rules.waveGap;
  tower.hp /= 2;
  standingArmy();
  commandArmy(a);
  const before = a.city.gold;
  decide();
  expect(tower.rep).toBeGreaterThan(0);
  expect(researching('tower')).toBe(true);
  decide();
  expect(researching('fort')).toBe(true);
  expect(a.city.gold).toBeLessThan(before);
});

test('wave repairs no longer hold up recruitment, one recruit per idle barracks', () => {
  const a = start();
  placeBuilding('saw', -14, -6, true);
  G.income[HUMAN].wood = ARMY.wood;
  const first = placeBuilding('barracks', -8, 8, true);
  const second = placeBuilding('barracks', 8, -8, true);
  const tower = placeBuilding('tower', 8, 8, true);
  tower.hp /= 2;
  G.dawnAt = G.rules.waveGap;
  standingArmy();
  commandArmy(a);
  expect(a.recruit.gold).toBeGreaterThanOrEqual(2 * UDEF.ranger.gold);
  decide();
  expect(tower.rep).toBeGreaterThan(0);
  expect(first.queue).toEqual(['ranger']);
  expect(second.queue).toEqual(['ranger']);
});

test('the player blueprint is built while a rich army keeps to its own purse', () => {
  const a = start();
  placeBuilding('saw', -14, -6, true);
  G.income[HUMAN].wood = ARMY.wood;
  const first = placeBuilding('barracks', -8, 8, true);
  expect(command({ t: 'blueprint', op: 'add', key: 'house', x: 7, z: 7 })).toBe('');
  standingArmy();
  commandArmy(a);
  a.recruit.gold = UDEF.ranger.gold - 1;
  a.city.gold = Math.min(a.city.gold, ARMY.rich.gold - 1); // a rich city would lend to recruiting
  decide();
  expect(BLD.at(-1)?.def.key).toBe('house');
  expect(first.queue).toEqual([]);
});

test('starved of wood the city adds sawmills up to the army cap once the existing ones are maxed', () => {
  const a = start();
  placeBuilding('barracks', -8, 8, true);
  placeBuilding('tower', 8, 8, true);
  const saws = Array.from({ length: ARMY.saws - 1 }, (_, i) => placeBuilding('saw', -14 + 9 * i, -14, true));
  for (const saw of saws) saw.lv = (UPG.saw?.length ?? 0) + 1;
  wallet(HUMAN).wood = CITY_ECON.timberCeiling - 1;
  G.income[HUMAN].wood = ARMY.wood - 1;
  standingArmy();
  commandArmy(a);
  let before = BLD.length;
  decide();
  expect(keys(before)).toContain('saw');
  for (const saw of BLD) if (saw.def.key === 'saw') saw.lv = (UPG.saw?.length ?? 0) + 1;
  before = BLD.length;
  decide();
  expect(keys(before)).not.toContain('saw');
});

test('after its first towers and second barracks the city raises the shop that sells potions', () => {
  const a = start();
  wallet(HUMAN).gold = 5000;
  wallet(HUMAN).wood = 5000;
  placeBuilding('saw', -14, -14, true).lv = (UPG.saw?.length ?? 0) + 1;
  placeBuilding('altar', 14, 0, true);
  for (let i = 0; i < ARMY.barracks; i++) placeBuilding('barracks', -8 + 8 * i, 8, true);
  for (let i = 0; i < CITY.houses; i++) placeBuilding('house', -16 + 6 * i, 16, true);
  for (let i = 0; i < CITY.firstTowers; i++) placeBuilding('tower', 8 + 4 * i, 8, true);
  G.income[HUMAN].wood = ARMY.wood;
  standingArmy();
  commandArmy(a);
  const before = BLD.length;
  decide();
  expect(researching('cc')).toBe(true);
  decide();
  decide();
  expect(keys(before)).toContain('shop');
  const stone = () => BLD.filter((b) => b.def.key === 'house' && b.lv === 2);
  expect(stone()).toHaveLength(0);
  decide();
  completeStudy('house');
  expect(stone()).toHaveLength(CITY.houses);
});
