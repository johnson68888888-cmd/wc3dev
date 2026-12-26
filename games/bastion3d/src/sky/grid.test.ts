// The power grid and its machines in a match: what must be held to raise them, who is cut off first when the current
// runs short, and what towers, station, pylons, overloader and shield do with it.
import { beforeEach, describe, expect, test } from 'vitest';
import { type Building, bDamage, bDestroy, placeBuilding } from '../buildings/buildings.ts';
import { reqMissing } from '../buildings/tech.ts';
import { BDEF, type BuildingKey } from '../data/buildings.ts';
import { MAP_PRESETS } from '../data/map-presets.ts';
import { CUT_FOR, GUN_KEYS, MECH_KEYS, MENDER, OVERLOAD, SHRINE_POWER, WARD } from '../data/sky-grid.ts';
import { ZTYPE } from '../data/zombies.ts';
import { freeNearFp, runSim } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { G, wallet } from '../sim/game-state.ts';
import { SOL, uDamage, uSpawn } from '../units/units.ts';
import { foundBaseAt } from '../world/found-base.ts';
import { CAMP, CELL, cellIdx, gBlock } from '../world/grid.ts';
import { zStatusLeft } from '../zombies/status.ts';
import { Z, zIndex, zRowOf, zSpawn } from '../zombies/zombies.ts';
import { gridNow, WORKS, worksOf } from './grid.ts';
import { gridLines } from './plants.ts';
import { TOWERS } from './roster.ts';

beforeEach(() => {
  newGame(1, 1, { ...MAP_PRESETS.find((p) => p.id === 'endless_plains')?.map, fog: 'off' } as never);
  foundBaseAt(CAMP.x, CAMP.z, false);
  // open ground: trees stop a level shot
  for (let c = 0; c < gBlock.length; c++) if (gBlock[c] === CELL.tree) gBlock[c] = CELL.free;
  zIndex();
  wallet(HUMAN).gold = wallet(HUMAN).wood = 9000;
  command({ t: 'deputy', on: false });
});
const put = (key: BuildingKey, dx = 9, dz = 0): Building =>
  placeBuilding(key, ...freeNearFp(key, CAMP.x + dx, CAMP.z + dz), true);
function hold(site: 'sky-works' | 'sky-shrine', own = 1): void {
  G.scn.own[LAYER.doc?.sites.findIndex((s) => s.appearance === site) ?? -1] = own;
}
const runs = (b: Building): boolean => !!worksOf(b)?.run;
/** A zombie that stands still and lasts. */
function dummy(x: number, z: number): number {
  const i = zSpawn(ZTYPE.fat, x, z);
  Z.hp[i] = Z.mhp[i] = 1e5;
  Z.stun[i] = 90;
  zIndex();
  return Z.id[i];
}
const row = (id: number): number => zRowOf(id, -1);

describe('what may be raised', () => {
  const need = (key: BuildingKey) => reqMissing(HUMAN, BDEF[key]);
  test('the workshop opens the first tier, with the shrine the second, with the emperor fallen the last', () => {
    expect([need('steam-plant'), need('rail-lance'), need('dragon-wrath')]).toEqual([
      'needWorks',
      'needWorks',
      'needEmperor',
    ]);
    hold('sky-works');
    expect([need('steam-plant'), need('mech-cannon'), need('rail-lance')]).toEqual(['', '', 'needShrine']);
    hold('sky-shrine');
    expect([need('rail-lance'), need('storm-reactor'), need('aegis-spire')]).toEqual(['', '', 'needEmperor']);
    G.scn.emperorFell = 1;
    for (const key of MECH_KEYS) expect(need(key), key).toBe('');
  });
  test('lost landmarks stop new ones and leave the old at work; the last tier is capped', () => {
    hold('sky-works');
    put('steam-plant');
    const gun = put('mech-cannon', -9);
    hold('sky-works', 0);
    runSim(1);
    expect(need('mech-cannon')).toBe('needWorks');
    expect(runs(gun)).toBe(true);
    hold('sky-works');
    G.scn.emperorFell = 1;
    put('dragon-wrath', 0, 12);
    expect(need('dragon-wrath')).toBe('mechCap:1');
    put('overloader', 0, -12);
    expect(need('overloader')).toBe('');
    put('overloader', 0, -14);
    expect(need('overloader')).toBe('mechCap:2');
  });
});

describe('the current', () => {
  test('a shortage cuts the station, then the last tower; more power brings them back after a while', () => {
    const plant = put('steam-plant');
    const [a, b] = [put('storm-gun', -9), put('storm-gun', -9, 8)];
    const station = put('repair-station', 0, 14);
    runSim(0.2);
    expect([a, b, station].map(runs)).toEqual([true, true, false]);
    expect(gridNow()).toEqual({ made: 20, asked: 26, cut: 1 });
    hold('sky-shrine');
    runSim(0.2);
    expect(gridNow().made).toBe(20 + SHRINE_POWER);
    expect(runs(station)).toBe(true);
    hold('sky-shrine', 0);
    bDestroy(plant, true);
    runSim(0.2);
    expect([a, b, station].map(runs)).toEqual([false, false, false]);
    hold('sky-shrine');
    runSim(CUT_FOR - 1);
    expect(runs(a)).toBe(false);
    runSim(1.5);
    expect([a, b, station].map(runs)).toEqual([true, true, true]);
  });
  test('the player may switch one off for the sake of another', () => {
    put('steam-plant');
    const [a, b, c] = [put('storm-gun', -9), put('storm-gun', -9, 8), put('storm-gun', -9, -8)];
    runSim(0.2);
    expect([a, b, c].map(runs)).toEqual([true, true, false]);
    expect(command({ t: 'mechPower', ids: [a.id], on: false })).toBe('');
    runSim(0.2);
    expect([a, b, c].map(runs)).toEqual([false, true, true]);
    expect(command({ t: 'mechPower', ids: [a.id], on: true })).toBe('');
    runSim(0.2);
    expect([a, b, c].map(runs)).toEqual([true, true, false]);
  });
  test('a tower without current is silent, ordinary towers do not care', () => {
    const [gun, bow] = [put('mech-cannon', -9), put('tower', 9)];
    const [p, q] = [dummy(gun.x - 8, gun.z), dummy(bow.x + 6, bow.z)];
    runSim(4);
    expect(Z.hp[row(p)]).toBe(1e5);
    expect(Z.hp[row(q)]).toBeLessThan(1e5);
    hold('sky-shrine');
    runSim(4);
    expect(Z.hp[row(p)]).toBeLessThan(1e5);
  });
});

test('a machine fells the trees it stands on; a house does not', () => {
  hold('sky-works');
  const at = { x: CAMP.x + 9, z: CAMP.z };
  const c = cellIdx(at.x, at.z);
  gBlock[c] = CELL.tree;
  expect(command({ t: 'build', key: 'house', ...at })).toBe('tree');
  expect(command({ t: 'build', key: 'steam-plant', ...at })).toBe('');
  expect(gBlock[c]).toBe(CELL.building);
});
describe('what it feeds', () => {
  beforeEach(() => hold('sky-shrine'));
  test.each(GUN_KEYS)('%s wounds a foe in reach', (key) => {
    const gun = put(key, -10);
    const id = dummy(gun.x - 9, gun.z);
    runSim(9);
    expect(TOWERS).toHaveLength(1);
    expect(Z.hp[row(id)]).toBeLessThan(1e5 - 50);
    bDestroy(gun, true);
    runSim(0.1);
    expect([TOWERS.length, WORKS.length]).toEqual([0, 0]);
  });
  test('the station mends machines, not walls or men', () => {
    const station = put('repair-station');
    const gun = put('mech-cannon', 6, 10);
    const wall = put('swall', 4, 9);
    const [wolf, man] = [uSpawn('storm-wolf', station.x, station.z + 8), uSpawn('ranger', station.x, station.z + 8)];
    for (const b of [gun, wall]) b.hp = b.mhp / 2;
    for (const s of [wolf, man]) s.hp = s.def.hp / 2;
    const was = man.hp;
    runSim(10);
    expect(gun.hp / gun.mhp).toBeCloseTo(0.5 + MENDER.heal * 10, 1);
    expect(wolf.hp / wolf.def.hp).toBeGreaterThan(0.55);
    expect(wall.hp).toBe(wall.mhp / 2);
    expect(man.hp - was).toBeLessThan(10);
  });
  test('two pylons close a line that slows whoever crosses it, once a beat', () => {
    const a = put('shock-pylon', -10, -7);
    const b = put('shock-pylon', -10, 7);
    // the first archers would shoot the dummy too
    for (const s of SOL) s.alive = false;
    runSim(0.2);
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(12);
    expect(gridLines()).toHaveLength(1);
    const id = dummy((a.x + b.x) / 2, (a.z + b.z) / 2);
    runSim(2);
    const lost = 1e5 - Z.hp[row(id)];
    expect(lost).toBeGreaterThan(20);
    expect(lost).toBeLessThan(120);
    expect(zStatusLeft(row(id), 'slow')).toBeGreaterThan(0);
  });
});
describe('the great machines', () => {
  beforeEach(() => hold('sky-shrine'));
  test('the overloader drives the towers near it, waits, and two do no more than one', () => {
    const [gun, one, two] = [put('mech-cannon', -10), put('overloader', -8, 9), put('overloader', -8, -10)];
    put('storm-reactor', 12, 0);
    runSim(0.2);
    expect(command({ t: 'overload', id: one.id })).toBe('');
    expect(command({ t: 'overload', id: two.id })).toBe('');
    runSim(1);
    expect(TOWERS.find((t) => t.own === gun.id)?.supply).toBe('over');
    expect(command({ t: 'overload', id: one.id })).toBe('rushWait');
    runSim(OVERLOAD.lasts);
    expect(TOWERS.find((t) => t.own === gun.id)?.supply).toBe('on');
    expect(command({ t: 'overload', id: gun.id })).toBe('notYours');
  });
  test('the shield bears blows for men and walls beneath it, breaks and comes back', () => {
    put('steam-plant', -12);
    const spire = put('aegis-spire', 0, 12);
    spire.hp = 1e5;
    const wall = put('swall', 3, 12);
    const man = uSpawn('ranger', spire.x + 3, spire.z + 3);
    const far = uSpawn('ranger', spire.x + WARD.r + 4, spire.z);
    runSim(2);
    for (const s of [man, far]) uDamage(s, 20, 'normal');
    bDamage(wall, 100, 'normal');
    expect([man.hp, wall.hp]).toEqual([man.def.hp, wall.mhp]);
    expect(far.hp).toBeLessThan(far.def.hp);
    for (let k = 0; k < 40; k++) bDamage(spire, 200, 'siege');
    expect(worksOf(spire)?.gone).toBeGreaterThan(0);
    bDamage(wall, 100, 'normal');
    expect(wall.hp).toBeLessThan(wall.mhp);
    runSim(WARD.down + WARD.close + 0.5);
    const { hp } = wall;
    bDamage(wall, 100, 'normal');
    expect(wall.hp).toBe(hp);
  });
});

test('a fight of powered machines goes on after a load as it would have', () => {
  hold('sky-shrine');
  put('steam-plant', 12, 0);
  const gun = put('rocket-rack', -10);
  put('shock-pylon', -14, 4);
  put('chain-spire', -10, 8);
  const over = put('overloader', -8, -10);
  for (let k = 0; k < 6; k++) zSpawn(ZTYPE.walker, gun.x - 12 - k, gun.z + k);
  zIndex();
  runSim(1);
  command({ t: 'overload', id: over.id });
  runSim(2.35);
  const save = structuredClone(saveGame());
  runSim(5);
  const end = stateHash();
  loadGame(save);
  runSim(5);
  expect(stateHash()).toBe(end);
});
