// Only paid orders, live production and successful deliveries drive the colony's work effects.
import { expect, test } from 'vitest';
import { HORDE_F as H, horde } from '../ai/horde-state.ts';
import { nestTroops } from '../ai/horde-troops.ts';
import { placeBuilding } from '../buildings/buildings.ts';
import { casualty } from '../buildings/outposts.ts';
import { HELL } from '../data/game.ts';
import { INDUSTRY } from '../data/horde-industry.ts';
import { openGround } from '../dev/test-fixtures.ts';
import { E, EV } from '../sim/events.ts';
import { newGame } from '../sim/game.ts';
import { G, wallet } from '../sim/game-state.ts';
import { fedSite, siteRunning } from './site-state.ts';

function deliveries() {
  const ids: number[] = [];
  for (let i = 0; i < EV.n; i++) if (EV.kind[i] === E.siteFed) ids.push(EV.id[i]);
  return ids;
}
test('a farm idles at capacity and resumes on a storage increase', () => {
  newGame(HELL.v, 3);
  const b = placeBuilding('R01', 12, 12, true, H);
  wallet(H).essence = INDUSTRY.cap[0];
  expect(siteRunning(b)).toBe(false);
  const h = horde();
  if (!h) throw Error('no horde');
  h.industry.stores++;
  expect(siteRunning(b)).toBe(true);
});
test('one unburned casualty powers only the recycler that earns the bone', () => {
  newGame(HELL.v, 3);
  openGround(10, 10, 8);
  placeBuilding('pit', 7, 12, true, H);
  const yard = placeBuilding('R05', 12, 12, true, H);
  const other = placeBuilding('R05', 12, 6, true, H);
  EV.clear();
  casualty(10, 11, true);
  expect(deliveries()).toEqual([]);
  casualty(10, 11, false);
  expect(deliveries()).toEqual([yard.id]);
  fedSite(yard.id);
  expect(siteRunning(yard)).toBe(true);
  expect(siteRunning(other)).toBe(false);
  G.time += 10;
  expect(siteRunning(yard)).toBe(false);
});
test('a paid forward raid wakes only its own portal once per dispatch', () => {
  newGame(HELL.v, 3);
  openGround(10, 10, 8);
  placeBuilding('nest', 7, 12, true, H);
  const portal = placeBuilding('T05', 14, 12, true, H);
  wallet(H).essence = 0;
  EV.clear();
  nestTroops(G.rules.waves);
  expect(deliveries()).toEqual([]);
  wallet(H).essence = INDUSTRY.cap[0];
  nestTroops(G.rules.waves);
  expect(G.spawnQ.some((q) => q.at === portal.id)).toBe(true);
  expect(deliveries()).toEqual([portal.id]);
});
