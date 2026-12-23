// AI orders use the same paid contracts as the human player.

import { expect, test } from 'vitest';
import { BLD, placeBuilding } from '../buildings/buildings.ts';
import { contracts } from '../buildings/contracts.ts';
import { trainStep } from '../buildings/train.ts';
import { PHASE } from '../data/army.ts';
import { BATTERY } from '../data/batteries.ts';
import { BDEF } from '../data/buildings.ts';
import { frontierSite, WARDENS } from '../data/frontier.ts';
import { MAP_PRESETS } from '../data/map-presets.ts';
import { UDEF } from '../data/units.ts';
import { freeNearFp } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { G, wallet } from '../sim/game-state.ts';
import { SOL, uSpawn } from '../units/units.ts';
import { CAMP } from '../world/grid.ts';
import { vExplored, vVisible } from '../world/vision.ts';
import { zDamage } from '../zombies/zombie-damage.ts';
import { Z, zRowOf } from '../zombies/zombies.ts';
import { mobileSupport } from './army.ts';
import { raiseBattery } from './battery.ts';
import { commission, saveForPost } from './contracts.ts';
import { playerDeputy } from './control-state.ts';
import { DEPUTY_BRAIN } from './deputy.ts';
import { routeMarker } from './landmarks.ts';
import { rotateField } from './relief.ts';

function start() {
  const map = MAP_PRESETS.find((p) => p.map.seed === 11808)?.map;
  if (!map) throw Error('no plains');
  newGame(1, 4, { ...map, start: 0, spawn: 'center' });
  expect(command({ t: 'deputy', level: 4, on: true })).toBe('');
  const a = playerDeputy().army;
  if (!a) throw Error('no commander');
  wallet(HUMAN).gold = wallet(HUMAN).wood = 5000;
  G.popCap[HUMAN] = 99;
  placeBuilding('tower', ...freeNearFp('tower', CAMP.x + 7, CAMP.z), true);
  placeBuilding('tower', ...freeNearFp('tower', CAMP.x - 7, CAMP.z), true);
  placeBuilding('barracks', ...freeNearFp('barracks', CAMP.x - 8, CAMP.z + 7), true);
  a.city.gold = a.city.wood = 500;
  a.recruit.gold = 300;
  return a;
}
function hire() {
  expect(DEPUTY_BRAIN.sense()).toBe(true);
  return commission();
}
test('an observed victory unlocks its own lord, charged once to the two unreserved purses', () => {
  const a = start();
  const b = placeBuilding('lordAltar', ...freeNearFp('lordAltar', CAMP.x + 8, CAMP.z - 7), true);
  expect(hire()).toBe(false);
  if (!G.stag) throw Error('missing stag');
  const i = zRowOf(G.stag.wild, -1);
  zDamage(i, Z.mhp[i] * 20, 'magic', false, true);
  a.recruit.gold = 0;
  a.city.gold = 100;
  expect(hire()).toBe(false);
  a.city.gold = 500;
  a.recruit.gold = 300;
  const gold = wallet(HUMAN).gold;
  expect(hire()).toBe(true);
  expect(b.queue).toEqual(['crown-stag']);
  expect(a.city.gold + a.recruit.gold).toBe(0);
  expect(wallet(HUMAN).gold).toBe(gold - UDEF['crown-stag'].gold);
  expect(hire()).toBe(false);
  trainStep(UDEF['crown-stag'].bt);
  expect(SOL.some((s) => s.alive && s.def.key === 'crown-stag' && s.f === HUMAN)).toBe(true);
  a.city.gold = 1000;
  expect(hire()).toBe(true);
  expect(b.queue).toEqual(['tomb-oak']);
});
test('unseen trade is unknown and losing a post closes its list even with a hall', () => {
  start();
  vVisible.fill(0);
  vExplored.fill(0);
  expect(routeMarker(0, 0, 1)).toBeUndefined();
  const diamond = LAYER.sites.at(-1);
  if (!diamond) throw Error('missing public marker');
  expect(routeMarker(diamond.x, diamond.z, 2)).toBe(diamond);
  vExplored.fill(1);
  const p = routeMarker(0, 0, 2);
  if (!p) throw Error('missing lodge');
  const i = LAYER.sites.indexOf(p);
  expect(i).toBeGreaterThanOrEqual(0);
  G.scn.mercenaries = true;
  const b = placeBuilding('mercenaryCamp', ...freeNearFp('mercenaryCamp', CAMP.x + 8, CAMP.z - 7), true);
  G.scn.own[i] = 1;
  const list = contracts(HUMAN, 'mercenaryCamp');
  expect(list.length).toBeGreaterThanOrEqual(3);
  G.scn.own[i] = 0;
  expect(hire()).toBe(false);
  G.scn.own[i] = 1;
  expect(hire()).toBe(true);
  expect(list).toContain(b.queue[0]);
});
test('a returning scout needs both rest and shelter before redeployment, including after load', () => {
  const a = start();
  const s = uSpawn('ranger', CAMP.x + 35, CAMP.z, HUMAN);
  const idx = SOL.indexOf(s);
  s.hp = s.def.hp / 2;
  a.patrol.ids.push(s.id);
  rotateField(a, (x) => {
    x.patrol.ids.length = 0;
  });
  expect(a.patrol.returning).toEqual([s.id]);
  loadGame(saveGame());
  const b = playerDeputy().army;
  if (!b) throw Error('lost commander');
  const idle = () => undefined;
  SOL[idx].x = CAMP.x;
  rotateField(b, idle);
  expect(b.patrol.returning).toEqual([s.id]);
  SOL[idx].hp = SOL[idx].def.hp;
  rotateField(b, idle);
  expect(b.patrol.returning).toEqual([]);
});

test('reinforce the threatened side but keep the first guard and stop if the flank is engaged', () => {
  const a = start();
  a.phase = PHASE.defend;
  a.front = 1;
  a.sides[1].pressure = 25;
  a.sides[1].threat = 10;
  a.sides[0].threat = 1;
  expect(mobileSupport(a, 0, 0)).toBe(false);
  expect(mobileSupport(a, 0, 1)).toBe(true);
  a.sides[0].threat = 9;
  expect(mobileSupport(a, 0, 1)).toBe(false);
});
test('the deputy cannot order a player-controlled altar or use reserve funds', () => {
  const a = start();
  if (!G.furnace) throw Error('missing lord');
  const i = zRowOf(G.furnace.wild, -1);
  zDamage(i, Z.mhp[i] * 20, 'magic', false, true);
  const b = placeBuilding('lordAltar', ...freeNearFp('lordAltar', CAMP.x + 8, CAMP.z - 7), true);
  const gold = wallet(HUMAN).gold;
  b.ai = false;
  expect(hire()).toBe(false);
  b.ai = true;
  a.city.gold = 0;
  a.recruit.gold = 0;
  expect(hire()).toBe(false);
  expect(wallet(HUMAN).gold).toBe(gold);
  expect(b.queue).toHaveLength(0);
});

test('a warden contract requires continuing occupation until the order, then survives losing the post', () => {
  const a = start();
  const site = LAYER.doc?.sites.findIndex((s) => frontierSite(s) === 'warden-lodge') ?? -1;
  expect(site).toBeGreaterThanOrEqual(0);
  G.scn.mercenaries = true;
  G.scn.own[site] = 1;
  a.city.gold = a.recruit.gold = 10;
  expect(hire()).toBe(false);
  expect(saveForPost()).toBe(true);
  G.scn.own[site] = 0;
  expect(saveForPost()).toBe(false);
  const b = placeBuilding('mercenaryCamp', ...freeNearFp('mercenaryCamp', CAMP.x + 8, CAMP.z - 7), true);
  G.scn.own[site] = 1;
  a.city.gold = 500;
  expect(hire()).toBe(true);
  const key = b.queue[0];
  expect(WARDENS).toContain(key);
  G.scn.own[site] = 0;
  trainStep(UDEF[key].bt);
  expect(SOL.some((s) => s.f === HUMAN && s.alive && s.def.key === key)).toBe(true);
  expect(hire()).toBe(false);
});
test('a cold battery respects current sight, the gate road and the city purse', () => {
  const a = start();
  G.wave = 6;
  const d = playerDeputy();
  function order() {
    for (let i = 0; i < BATTERY.ranks.length; i++) {
      d.cursor = i * BATTERY.interval;
      DEPUTY_BRAIN.sense();
      if (raiseBattery()) return true;
    }
    return false;
  }
  vVisible.fill(0);
  expect(order()).toBe(false);
  vVisible.fill(1);
  vExplored.fill(1);
  a.city.gold = BDEF.frost.gold - 1;
  expect(order()).toBe(false);
  a.city.gold = BDEF.frost.gold;
  const cash = wallet(HUMAN).gold;
  expect(order()).toBe(true);
  const tower = BLD.find((b) => b.alive && b.def.key === 'frost');
  if (!tower) throw Error('missing battery');
  expect(Math.min(Math.abs(tower.x - CAMP.x), Math.abs(tower.z - CAMP.z))).toBeGreaterThan(2);
  expect(wallet(HUMAN).gold).toBe(cash - BDEF.frost.gold);
  expect(a.city.gold).toBe(0);
});
