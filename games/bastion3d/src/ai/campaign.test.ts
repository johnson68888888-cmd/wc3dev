// Full delegation spends the recruiting purse independently of construction and keeps production running.

import { expect, test } from 'vitest';
import { BLD, bDestroy, placeBuilding } from '../buildings/buildings.ts';
import { trainApply } from '../buildings/train.ts';
import { CITY, CITY_ECON, DEPUTY, DEPUTY_STYLE, type DeputyStyle } from '../data/ai.ts';
import { ARMY, PHASE, QUOTAS } from '../data/army.ts';
import { BDEF } from '../data/buildings.ts';
import { TECH_MAX } from '../data/research.ts';
import { UDEF } from '../data/units.ts';
import { completeStudy, freshGame, runSim, standingArmy } from '../dev/test-fixtures.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { popUsed, uSpawn } from '../units/units.ts';
import { think } from './brain.ts';
import { commandArmy } from './commander.ts';
import { playerDeputy } from './control-state.ts';
import { DEPUTY_BRAIN } from './deputy.ts';

function start(style: DeputyStyle = 'balanced') {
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

test.each(['balanced', 'army', 'turtle'] as const)('%s trains during waves to its L4 population target', (style) => {
  const a = start(style);
  const unit = DEPUTY_STYLE[style].recruit;
  const target = ARMY.population[style];
  const first = placeBuilding('barracks', -8, -8, true);
  const second = placeBuilding('barracks', 8, 8, true);
  placeBuilding('tower', -8, 8, true);
  placeBuilding('saw', 8, -8, true);
  G.income[HUMAN].wood = ARMY.wood;
  G.tech.fort = G.tech.armor = G.tech.weapon = TECH_MAX;
  G.popCap[HUMAN] = target + UDEF.hero.pop + UDEF[unit].pop;
  for (let i = 0; i < target - UDEF[unit].pop; i++) uSpawn('ranger', 0, 6);
  G.dawnAt = G.rules.waveGap;
  commandArmy(a);
  a.city.gold = Math.min(a.city.gold, ARMY.rich.gold - 1); // not rich: the L4 target stays
  expect(QUOTAS[style][PHASE.defend][0]).toBe(QUOTAS[style][PHASE.grow][0]);
  const before = BLD.length;
  decide();
  expect(first.queue).toEqual([unit]);
  expect(popUsed(HUMAN)).toBe(target);
  decide();
  expect(second.queue).toEqual([]);
  expect(BLD).toHaveLength(before);
});

test('with no wood even turtle buys a ranger, leaving the city and hero shares alone', () => {
  const a = start('turtle');
  const b = placeBuilding('barracks', -8, -8, true);
  placeBuilding('tower', 8, 8, true);
  wallet(HUMAN).wood = 0;
  standingArmy();
  commandArmy(a);
  const { gold } = a.recruit;
  const city = { ...a.city };
  const hero = { ...a.hero };
  decide();
  expect(b.queue).toEqual(['ranger']);
  expect(a.recruit.gold).toBe(gold - UDEF.ranger.gold);
  expect(a.city).toEqual(city);
  expect(a.hero).toEqual(hero);
});

test('recruitment respects the missing hero slot, ongoing research and player control', () => {
  const a = start();
  const lab = placeBuilding('barracks', -8, 8, true);
  const held = placeBuilding('barracks', 8, 8, true);
  const free = placeBuilding('barracks', -8, -8, true);
  expect(command({ t: 'research', id: lab.id, key: 'weapon' })).toBe('');
  expect(command({ t: 'ctl', ids: { buildings: [lab.id] }, ai: true })).toBe('');
  expect(command({ t: 'ctl', ids: { buildings: [held.id] }, ai: false })).toBe('');
  G.dawnAt = G.rules.waveGap;
  G.popCap[HUMAN] = UDEF.hero.pop;
  commandArmy(a);
  decide();
  expect(free.queue).toEqual([]);
  G.popCap[HUMAN] += UDEF.ranger.pop;
  decide();
  expect(lab.queue).toEqual([]);
  expect(held.queue).toEqual([]);
  expect(free.queue).toEqual(['ranger']);
});

test('low wood income puts a saw upgrade ahead of expanding the town and upgrading towers', () => {
  const a = start();
  placeBuilding('wall', 7, -7, true);
  const saw = placeBuilding('saw', 14, 6, true);
  const tower = placeBuilding('tower', -8, -8, true);
  wallet(HUMAN).wood = CITY_ECON.timberCeiling - 1;
  G.income[HUMAN].wood = ARMY.wood - 1;
  commandArmy(a);
  decide();
  completeStudy('saw');
  expect(saw.lv).toBe(2);
  expect(tower.lv).toBe(1);
  expect(BLD.at(-1)).toBe(tower);
});

test('a lost barracks takes precedence over housing and competing rebuilds', () => {
  const a = start();
  placeBuilding('altar', 7, 7, true);
  placeBuilding('saw', -14, 6, true);
  bDestroy(placeBuilding('tower', -8, -8, true));
  bDestroy(placeBuilding('barracks', 8, -8, true));
  expect(playerDeputy().ruins.map((r) => BLD[r.id].def.key)).toEqual(['tower']);
  G.time += DEPUTY.rebuildDelay;
  G.income[HUMAN].wood = ARMY.wood;
  commandArmy(a);
  decide();
  expect(BLD.at(-1)?.def.key).toBe('barracks');
});

test('an expensive rebuild waits for wood income even when already affordable', () => {
  const a = start();
  const saw = placeBuilding('saw', 14, 6, true);
  placeBuilding('barracks', 8, -8, true);
  const engine = placeBuilding('catapult', -8, -8, true);
  bDestroy(engine);
  G.time += DEPUTY.rebuildDelay;
  wallet(HUMAN).wood = CITY_ECON.timberCeiling - 1;
  G.income[HUMAN].wood = ARMY.wood - 1;
  standingArmy();
  commandArmy(a);
  a.recruit.gold = 0;
  decide();
  completeStudy('saw');
  expect(saw.lv).toBe(2);
  expect(playerDeputy().ruins).toHaveLength(1);
  G.income[HUMAN].wood = ARMY.wood;
  decide();
  expect(BLD.find((b) => b.alive && b.def.key === 'catapult')).toMatchObject({ x: engine.x, z: engine.z });
  expect(playerDeputy().ruins).toEqual([]);
});

test('a taken-over barracks is left alone and does not count towards AI production', () => {
  const a = start();
  const held = placeBuilding('barracks', -8, -8, true);
  placeBuilding('altar', 7, 7, true);
  placeBuilding('saw', -14, 6, true);
  expect(command({ t: 'ctl', ids: { buildings: [held.id] }, ai: false })).toBe('');
  G.income[HUMAN].wood = ARMY.wood;
  commandArmy(a);
  decide();
  expect(BLD.at(-1)).toMatchObject({ def: { key: 'barracks' }, done: false, ai: true });
  expect(held.queue).toEqual([]);
  bDestroy(held);
  expect(playerDeputy().ruins).toEqual([]);
});

test('after losing both altar and barracks the city saves for the barracks first', () => {
  const a = start();
  placeBuilding('saw', 14, 6, true);
  bDestroy(placeBuilding('barracks', -7, 7, true));
  G.hero.summoned = true;
  G.income[HUMAN].wood = ARMY.wood;
  commandArmy(a);
  a.city.wood = BDEF.barracks.wood - 1;
  decide();
  expect(BLD).toHaveLength(3);
  a.city.wood++;
  decide();
  expect(BLD.at(-1)?.def.key).toBe('barracks');
});

test('a full town restores wood production before the automatic population house', () => {
  const a = start();
  const saw = placeBuilding('saw', 14, 6, true);
  placeBuilding('barracks', -8, -8, true);
  wallet(HUMAN).wood = CITY_ECON.timberCeiling - 1;
  G.income[HUMAN].wood = ARMY.wood - 1;
  G.popCap[HUMAN] = popUsed(HUMAN);
  commandArmy(a);
  decide();
  completeStudy('saw');
  expect(saw.lv).toBe(2);
  expect(BLD.some((b) => b.def.key === 'house')).toBe(false);
});

test('an idle second barracks researches while the first trains when wood income is secure', () => {
  const a = start();
  placeBuilding('saw', 14, 6, true);
  const first = placeBuilding('barracks', -8, -8, true);
  const second = placeBuilding('barracks', 8, 8, true);
  G.tech.fort = TECH_MAX;
  G.income[HUMAN].wood = ARMY.wood;
  trainApply(first, 'ranger');
  commandArmy(a);
  decide();
  expect(first.queue).toEqual(['ranger']);
  expect(second.queue).toEqual([]);
  expect(G.research).toMatchObject([{ id: second.id, key: 'weapon' }]);
});

test('a wave allows production to recover but keeps ordinary construction on hold', () => {
  const a = start();
  placeBuilding('altar', -8, 8, true);
  placeBuilding('wall', 7, 7, true);
  bDestroy(placeBuilding('saw', 14, 6, true));
  expect(playerDeputy().ruins).toEqual([]);
  G.dawnAt = G.rules.waveGap;
  commandArmy(a);
  for (let i = 0; i < CITY.resourceRing.length; i++) decide();
  const sites = BLD.filter((b) => !b.done);
  expect(sites.some((b) => b.def.key === 'saw')).toBe(true);
  expect(sites.some((b) => b.def.key === 'barracks')).toBe(true);
  expect(sites.every((b) => b.def.key === 'saw' || b.def.key === 'barracks')).toBe(true);
});

test('a mature city invests surplus in ballistas without taking the army or hero budgets', () => {
  const a = start();
  G.tech.weapon = G.tech.armor = G.tech.fort = TECH_MAX;
  const fund = () => {
    wallet(HUMAN).gold = ARMY.surplus.gold * 10;
    wallet(HUMAN).wood = ARMY.surplus.wood * 10;
  };
  fund();
  const built = () => BLD.some((b) => b.alive && b.def.key === 'ballista' && b.lv > 1);
  expect(runSim(G.rules.firstWave * 2, built, fund)).toBe(true);
  expect(a.hero.gold).toBeGreaterThan(0);
  expect(a.recruit.gold).toBeGreaterThan(0);
});

test('the opening prioritizes the altar before defenses, then pairs barracks for research and training', () => {
  start();
  expect(
    runSim(BDEF.barracks.bt * CITY.houses, () => BLD.filter((b) => b.def.key === 'barracks').length >= ARMY.barracks),
  ).toBe(true);
  const altar = BLD.findIndex((b) => b.def.key === 'altar');
  expect(altar).toBeGreaterThan(0);
  const tower = BLD.findIndex((b) => b.def.key === 'tower');
  expect(tower).toBeGreaterThan(altar);
  expect(BLD.slice(0, tower).filter((b) => b.def.key === 'saw').length).toBeGreaterThanOrEqual(CITY.saws);
});
