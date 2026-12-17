// One think can run several actions: each re-checks the money left after the ones before it (the reserve and the
// L4 city share hold), and maintenance never fills the candidate rows that recruiting needs.
import { expect, test } from 'vitest';
import { BLD, bDestroy, placeBuilding } from '../buildings/buildings.ts';
import { repairCost } from '../buildings/repair.ts';
import { DEPUTY } from '../data/ai.ts';
import { ARMY } from '../data/army.ts';
import { BDEF } from '../data/buildings.ts';
import { UDEF } from '../data/units.ts';
import { findSpot, freeNearFp, freshGame } from '../dev/test-fixtures.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { popUsed } from '../units/units.ts';
import { think } from './brain.ts';
import { commandArmy } from './commander.ts';
import { heroPilot, playerDeputy } from './control-state.ts';
import { DEPUTY_BRAIN } from './deputy.ts';
import { recruit } from './deputy-recruit.ts';
import { OWN } from './own-view.ts';

function decide(): void {
  expect(DEPUTY_BRAIN.sense()).toBe(true);
  think(DEPUTY_BRAIN);
}

/** A full town wanting a house and a tower repair; returns the tower and the repair's wood. */
function wants(level: 2 | 4) {
  freshGame(true);
  expect(command({ t: 'deputy', on: true, level, keep: 1 })).toBe('');
  placeBuilding('barracks', ...findSpot('barracks'), true);
  placeBuilding('house', ...freeNearFp('house', 8, 8), true);
  const tower = placeBuilding('tower', ...findSpot('tower'), true);
  for (const b of BLD) b.hp = b.mhp;
  tower.hp = tower.mhp * 0.2;
  tower.hitT = -99;
  G.popCap[HUMAN] = popUsed(HUMAN);
  wallet(HUMAN).gold = 100_000;
  const wood = repairCost(tower)?.wood ?? 0;
  expect(wood).toBeGreaterThan(0);
  return { tower, wood };
}

const houses = () => BLD.filter((b) => b.alive && b.def.key === 'house').length;

test('at L2 a house and a repair that fit only one at a time never take wood below the reserve', () => {
  const { tower, wood } = wants(2);
  const keep = DEPUTY.keeps[1].wood;
  wallet(HUMAN).wood = keep + BDEF.house.wood + wood - 1;
  decide();
  expect(wallet(HUMAN).wood).toBeGreaterThanOrEqual(keep);
  expect(Number(houses() > 1) + Number(tower.rep > 0)).toBe(1);
});

test('at L2 both go ahead when the wood covers both', () => {
  const { tower, wood } = wants(2);
  wallet(HUMAN).wood = DEPUTY.keeps[1].wood + BDEF.house.wood + wood;
  decide();
  expect(houses()).toBe(2);
  expect(tower.rep).toBeGreaterThan(0);
});

test('at L4 the city share is re-checked between a repair and a rebuild and never goes below zero', () => {
  const { tower, wood } = wants(4);
  G.popCap[HUMAN] = popUsed(HUMAN) + 10; // no house wanted
  placeBuilding('saw', 14, -6, true);
  G.income[HUMAN].wood = ARMY.wood;
  const ruin = placeBuilding('tower', ...findSpot('tower'), true);
  bDestroy(ruin);
  const d = playerDeputy();
  d.ruins.length = 0;
  d.ruins.push({ id: ruin.id, t: G.time - DEPUTY.rebuildDelay - 1 });
  wallet(HUMAN).wood = 100_000;
  const a = d.army;
  if (!a) throw Error('missing army');
  commandArmy(a);
  a.city.wood = BDEF.tower.wood + wood - 1;
  decide();
  expect(a.city.wood).toBeGreaterThanOrEqual(0);
  expect(Number(tower.rep > 0) + Number(BLD.length > ruin.id + 1)).toBe(1);
});

test.each([0, 60, 61])('recruiting still runs with %i rebuild candidates', (n) => {
  freshGame(true);
  expect(command({ t: 'deputy', level: 4, style: 'turtle' })).toBe('');
  const a = playerDeputy().army;
  if (!a) throw Error('missing army');
  const barracks = placeBuilding('barracks', -8, -8, true);
  placeBuilding('saw', 14, -6, true);
  G.income[HUMAN].wood = ARMY.wood; // a settled town, not one recovering its economy
  const ruin = placeBuilding('tower', ...findSpot('tower'), true);
  bDestroy(ruin);
  wallet(HUMAN).gold = 100_000;
  wallet(HUMAN).wood = 100_000;
  commandArmy(a);
  a.recruit.wood = 0; // rangers only: the style's own unit may still need research
  const d = playerDeputy();
  d.ruins.length = 0;
  for (let i = 0; i < n; i++) d.ruins.push({ id: ruin.id, t: G.time - DEPUTY.rebuildDelay - 1 });
  // Every later action also wants a row: a house (one free slot), a blueprint, the city plan and recruiting.
  G.popCap[HUMAN] = popUsed(HUMAN) + 1;
  heroPilot().on = false; // no hero slot held back from that last place
  d.plans.push({ key: 'house', x: 30, z: 30 });
  decide();
  const c = DEPUTY_BRAIN.cands;
  const acts = new Set(Array.from(c.act.subarray(0, c.n)));
  expect([...acts].sort()).toEqual([1, 2, 3, 4, 5].slice(n ? 0 : 1));
  expect(barracks.queue.length).toBeGreaterThan(0);
});

test.each([
  [3, 3, 3],
  [1, 3, 1],
  [3, 2, 2],
])('L4 has funds for %i, room for %i and trains %i', (cash, room, n) => {
  freshGame(true);
  expect(command({ t: 'deputy', level: 4 })).toBe('');
  const a = playerDeputy().army;
  if (!a) throw Error('missing army');
  const bars = [-8, 0, 8].map((x) => placeBuilding('barracks', x, -8, true));
  a.recruit.gold = cash * UDEF.ranger.gold;
  G.popCap[HUMAN] = room * UDEF.ranger.pop + UDEF.hero.pop;
  OWN.popFree = G.popCap[HUMAN];
  OWN.gold = 0;
  expect(recruit()).toBe(true);
  expect(bars.filter((b) => b.queue.length === 1)).toHaveLength(n);
  expect(a.recruit.gold).toBe((cash - n) * UDEF.ranger.gold);
});
