// The horde's buildings (design/horde-buildings.md): 噩梦 (or the 完整阵营 world rule) raises a hive and nests with their
// guards; rot ground grows round them, keeps the player from building there, heals the horde, burns back under fire
// and recedes once its nest fell; soldiers and towers attack enemy buildings; all nests down and the King dead wins.
import { expect, test } from 'vitest';
import { BDEF } from '../data/buildings.ts';
import { FACTION } from '../data/factions.ts';
import { ROT } from '../data/horde-buildings.ts';
import { DEFAULT_MAP } from '../data/map.ts';
import { DEFAULT_RULES } from '../data/rules.ts';
import { ZTYPE } from '../data/zombies.ts';
import { runSim } from '../dev/test-fixtures.ts';
import { holds } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { reasonKey } from '../sim/reason.ts';
import { uSpawn } from '../units/units.ts';
import { cellIdx, gRotBlock, terrData } from '../world/grid.ts';
import { Z, ZSTATE, zIndex, zRowOf, zSpawn } from '../zombies/zombies.ts';
import { BLD, type Building, bDamage, bDestroy, footprint, placeBuilding } from './buildings.ts';
import { buildCheck } from './tech.ts';

const H = FACTION.horde;
const lairs = (): Building[] =>
  BLD.filter((b) => b.alive && b.f === H && (b.def.key === 'hive' || b.def.key === 'nest'));
const rotAt = (x: number, z: number): boolean => holds(terrData, cellIdx(x, z), H);

/** A nightmare game with no wave due. */
function nightmare(seed = 3): void {
  newGame(2.2, seed);
  G.nextWave = 1e9;
}

test('normal through nightmare raise hidden guarded nests', () => {
  nightmare();
  const all = lairs();
  expect(all.filter((b) => b.def.key === 'hive')).toHaveLength(1);
  expect(all.length).toBeGreaterThanOrEqual(2);
  expect(all.every((b) => b.done && !b.seen)).toBe(true);
  let guards = 0;
  for (let i = 0; i < Z.n; i++)
    if (Z.f[i] === H && all.some((b) => Math.hypot(Z.x[i] - b.x, Z.z[i] - b.z) < 12)) guards++;
  expect(guards).toBeGreaterThan(0);
  for (const d of [1, 1.5]) {
    newGame(d, 3);
    expect(lairs().length).toBeGreaterThan(0);
  }
  newGame(1, 3, DEFAULT_MAP, { ...DEFAULT_RULES, horde: 'full' });
  expect(lairs().length).toBeGreaterThanOrEqual(2);
});

test('rot grows round a nest, blocks player building, burns back and recedes once the nest fell', () => {
  nightmare();
  const n = lairs()[1] as Building;
  runSim(2);
  const edge = n.x + n.def.w / 2 + 3;
  expect(rotAt(edge, n.z)).toBe(true);
  const why = buildCheck(FACTION.player, BDEF.house, footprint(BDEF.house, edge, n.z), true);
  expect(reasonKey(why)).toBe('foeTerr');
  const c = cellIdx(edge, n.z);
  gRotBlock[c] = G.time + ROT.burnBlock;
  runSim(ROT.tick * 2);
  expect(rotAt(edge, n.z)).toBe(false);
  bDestroy(n);
  runSim(ROT.recede + ROT.burnBlock + 2);
  expect(rotAt(n.x + n.def.w / 2 + 1, n.z)).toBe(false);
});

test('a horde building off its rot decays; the horde heals on its rot', () => {
  nightmare();
  const n = lairs()[1] as Building;
  runSim(2);
  const pool = placeBuilding('pool', n.x + n.def.w / 2 + 4, n.z, true, H);
  bDestroy(n);
  const hp = pool.hp;
  runSim(ROT.recede + 5);
  expect(pool.alive ? pool.hp : 0).toBeLessThan(hp);
  const hive = lairs()[0] as Building;
  const i = zSpawn(ZTYPE.walker, hive.x + hive.def.w / 2 + 2, hive.z, true);
  Z.f[i] = H;
  Z.hp[i] *= 0.5;
  const [id, was] = [Z.id[i], Z.hp[i]];
  zIndex();
  runSim(3);
  expect(Z.hp[zRowOf(id, i)]).toBeGreaterThan(was);
});

test('a ranger with no zombie near shoots an enemy building in range; a hit spike tower wakes its nest guards', () => {
  nightmare();
  const n = lairs()[1] as Building;
  Z.n = 0;
  zIndex();
  const s = uSpawn('ranger', n.x + n.def.w / 2 + 6, n.z);
  const hp = n.hp;
  runSim(4);
  expect(s.alive).toBe(true);
  expect(n.hp).toBeLessThan(hp);
  const spike = placeBuilding('spike', n.x, n.z - n.def.w / 2 - 6, true, H);
  const g = zSpawn(ZTYPE.walker, spike.x + 5, spike.z, false);
  Z.f[g] = H;
  zIndex();
  bDamage(spike, 1, 'normal');
  runSim(3);
  expect(Z.state[g]).toBe(ZSTATE.active);
});

test('every nest down and the King dead wins the game early', () => {
  nightmare();
  for (const b of lairs().slice(1)) bDestroy(b);
  expect(G.over).toBe(false);
  bDestroy(lairs()[0] as Building); // the hive: the King comes out at once, enraged
  expect(G.bossId).toBeGreaterThanOrEqual(0);
  expect(G.over).toBe(false);
  G.bossDead = true;
  runSim(0.2);
  expect(G.over).toBe(true);
  expect(G.won).toBe(true);
});
