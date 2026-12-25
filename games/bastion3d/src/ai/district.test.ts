// Paid civilian construction, safe wartime relocation and the colony's next production bottleneck.
import { expect, test } from 'vitest';
import { BLD, bDamage, footprint } from '../buildings/buildings.ts';
import { CITY, CITY_ECON } from '../data/ai.ts';
import { BDEF } from '../data/buildings.ts';
import { DISTRICT as D } from '../data/district.ts';
import { HELL } from '../data/game.ts';
import { DEFAULT_MAP } from '../data/map.ts';
import { MAP_PRESETS } from '../data/map-presets.ts';
import { DEFAULT_RULES } from '../data/rules.ts';
import { runSim } from '../dev/test-fixtures.ts';
import { LEDGER_SECONDS } from '../meta/run-stats.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { G, wallet } from '../sim/game-state.ts';
import { stockLimit } from '../sim/storage.ts';
import { findRecommendedBase } from '../world/found-base.ts';
import { vVisible } from '../world/vision.ts';
import { city, countBuildings, counts } from './city-verbs.ts';
import { playerDeputy } from './control-state.ts';
import { sallyLane } from './deputy-routes.ts';
import { beginSites, bestSite } from './deputy-sites.ts';
import { housingGoal, investDistrict } from './district.ts';
import { HORDE_F as H, horde } from './horde-state.ts';
import { industryShortfall } from './horde-stock.ts';
import { OWN, senseOwn } from './own-view.ts';

const homes = () => BLD.filter((b) => b.f === HUMAN && b.def.key === 'house' && b.alive);
function start(seed = 6) {
  newGame(1, 11, { ...DEFAULT_MAP, seed });
  expect(command({ t: 'deputy', level: 4, on: true })).toBe('');
  const a = playerDeputy().army;
  if (!a) throw Error('missing commander');
  return a;
}
test('default L4 builds a tax base and parallel lots before the second wave', () => {
  start(8);
  let parallel = false;
  runSim(LEDGER_SECONDS * 3, () => {
    if (!parallel) parallel = homes().filter((b) => !b.done).length > 1;
    return false;
  });
  const complete = homes().filter((b) => b.done);
  expect(complete.length).toBeGreaterThan(CITY.houses);
  expect(parallel).toBe(true);
  for (const b of complete) expect(sallyLane(b.def, footprint(b.def, b.x, b.z), OWN.homeX, OWN.homeZ)).toBe(false);
}, 60000);

test('the estate budget follows cash flow and saturates even in endless play', () => {
  newGame(HELL.v, 11, DEFAULT_MAP, { ...DEFAULT_RULES, endless: true });
  const w = wallet(HUMAN);
  G.wave = G.rules.waves + D.estateLimit;
  countBuildings(true);
  counts.house = D.estateLimit - 1;
  G.income[HUMAN].gold = 0;
  w.gold = 0;
  senseOwn(0, 0);
  expect(housingGoal()).toBe(D.estateLimit);
  w.gold = stockLimit(HUMAN, 'gold');
  OWN.popFree = BDEF.house.pop;
  expect(housingGoal()).toBe(counts.house);
  G.wave = D.districts[1][0];
  counts.house = D.districts[1][1];
  w.gold = 0;
  expect(housingGoal()).toBeGreaterThan(counts.house);
  G.income[HUMAN].gold = CITY_ECON.goldBuffer;
  OWN.wood = 0;
  expect(housingGoal()).toBe(counts.house);
});

test('war work respects reserves, visibility and recently destroyed lots', () => {
  const a = start();
  runSim(LEDGER_SECONDS * 3);
  const w = wallet(HUMAN);
  const fallen = homes().filter((b) => b.done);
  expect(fallen.length).toBeGreaterThan(0);
  for (const b of fallen.slice(0, CITY.houses)) bDamage(b, 1e6, 'siege');
  countBuildings(true);
  city.wave = true;
  w.wood = CITY_ECON.timberCeiling;
  a.city.wood = w.wood;
  G.factions[HUMAN].mem.thinks = D.housingPulse;
  senseOwn(0, w.wood - BDEF.house.wood);
  beginSites();
  expect(investDistrict()).toBe(false);
  senseOwn(0, 0);
  const before = w.wood;
  for (let turn = 1; turn <= CITY.lots.length; turn++) {
    beginSites();
    G.factions[HUMAN].mem.thinks = turn * D.housingPulse;
    if (investDistrict()) break;
  }
  const next = BLD.at(-1);
  expect(next?.def.key).toBe('house');
  expect(w.wood).toBe(before - BDEF.house.wood);
  expect(fallen.some((b) => !b.alive && b.x === next?.x && b.z === next.z)).toBe(false);
  vVisible.fill(0);
  beginSites();
  expect(bestSite('house', CITY.slice, 0)).toBeNull();
}, 60000);

test('industrial projection selects only a missing resource and charges the real director for expansion', () => {
  newGame(2.2, 13, { ...DEFAULT_MAP, seed: 6 });
  const h = horde();
  if (!h) throw Error('missing colony');
  const sites = (key: string) => BLD.filter((b) => b.f === H && b.alive && b.def.key === key);
  expect(runSim(LEDGER_SECONDS * 5, () => !!sites('R03')[0]?.done)).toBe(true);
  const w = wallet(H);
  const saved = { ...w };
  for (const k of ['essence', 'bone', 'soul'] as const) w[k] = stockLimit(H, k);
  expect(industryShortfall(h)).toBeUndefined();
  for (const [key, site] of [
    ['essence', 'R01'],
    ['bone', 'R02'],
    ['soul', 'R03'],
  ] as const) {
    w[key] = 0;
    expect(industryShortfall(h)).toBe(site);
    w[key] = stockLimit(H, key);
  }
  Object.assign(w, saved);
  expect(runSim(LEDGER_SECONDS * 5, () => sites('R01').filter((b) => b.done).length > 1)).toBe(true);
}, 60000);

test('a razed quarter is rebuilt every think, a crew for each lost home', () => {
  start();
  runSim(LEDGER_SECONDS * 3);
  const w = wallet(HUMAN);
  const standing = homes().filter((b) => b.done);
  for (const b of standing.slice(0, D.razed)) bDamage(b, 1e6, 'siege');
  G.wave = 3;
  const before = homes().length;
  for (let turn = 1; turn <= CITY.lots.length * 2; turn++) {
    w.wood = stockLimit(HUMAN, 'wood');
    countBuildings(true);
    senseOwn(0, 0);
    beginSites();
    G.factions[HUMAN].mem.thinks = turn;
    investDistrict();
  }
  expect(homes().length - before).toBeGreaterThan(D.builders);
}, 60000);

test('the halls the city lives by stand inside the walls, even on open plains', () => {
  const plains = MAP_PRESETS.find((p) => p.id === 'endless_plains');
  newGame(1, 4, plains?.map);
  const [x, z] = findRecommendedBase();
  expect(command({ t: 'foundBase', x, z })).toBe('');
  expect(command({ t: 'deputy', level: 4, on: true })).toBe('');
  runSim(LEDGER_SECONDS * 3);
  for (const key of ['altar', 'barracks']) {
    const b = BLD.find((o) => o.alive && o.f === HUMAN && o.def.key === key);
    if (!b) throw Error(`no ${key}`);
    expect(Math.max(Math.abs(b.x - OWN.homeX), Math.abs(b.z - OWN.homeZ))).toBeLessThan(CITY.front);
  }
}, 60000);
