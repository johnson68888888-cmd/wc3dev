// Boss rules: it enters roaring and wakes dormant zombies within wakeR; its slam hits soldiers and buildings;
// walking through a crowd it shoves zombies aside, never off the map or into trees.
import { expect, test } from 'vitest';
import { placeBuilding } from '../buildings/buildings.ts';
import { SOLDIER } from '../data/units.ts';
import { BOSS_DEF, ZT, ZTYPE } from '../data/zombies.ts';
import { findSpot, freeNear, freshGame, runSim } from '../dev/test-fixtures.ts';
import { G } from '../sim/game-state.ts';
import { uSpawn } from '../units/units.ts';
import { blockedAt } from '../world/grid.ts';
import { Z, zId, zSpawn } from '../zombies/zombies.ts';
import { BOSS, bossSpawned } from './boss-state.ts';

/** Spawns the boss at (x, z) facing +z, as the final wave does. */
function spawnBoss(x: number, z: number): number {
  const i = zSpawn(ZTYPE.boss, x, z, true);
  G.bossId = zId(i);
  Z.yaw[i] = 0;
  bossSpawned();
  return i;
}

test('boss: enters roaring; the roar wakes dormant zombies within wakeR only', () => {
  freshGame(true);
  const near = zSpawn(ZTYPE.walker, ...freeNear(-40, -40 + BOSS_DEF.wakeR - 6), false);
  const far = zSpawn(ZTYPE.walker, ...freeNear(-40, -40 + BOSS_DEF.wakeR + 8), false);
  spawnBoss(-40, -40);
  expect(BOSS.act).toBe('roar');
  runSim(BOSS_DEF.roarDur);
  expect([Z.state[near], Z.state[far]]).toEqual([1, 0]);
});

test('boss: the slam kills a ranger in reach and damages a building next to it', () => {
  freshGame(true);
  const [bx, bz] = findSpot('house', 14);
  const house = placeBuilding('house', bx, bz, true);
  spawnBoss(bx, bz - 4.5);
  BOSS.roarT = -1e9;
  BOSS.act = 'walk';
  const s = uSpawn('ranger', bx, bz - 4.5 + 2.5);
  expect(runSim(BOSS_DEF.attackDur, () => BOSS.act === 'attack')).toBe(true);
  runSim(BOSS_DEF.impactAt + 0.1);
  expect(s.alive).toBe(false);
  runSim(BOSS_DEF.attackDur * 3, () => house.hp < house.def.hp);
  expect(house.hp).toBeLessThanOrEqual(house.def.hp - ZT[ZTYPE.boss].bdmg);
});

test('boss: a soldier inside its body is pushed out', () => {
  freshGame(true);
  const [bx, bz] = freeNear(-12, -14);
  const i = spawnBoss(bx, bz);
  const s = uSpawn('ranger', bx, bz);
  s.x = bx + 0.5;
  s.z = bz;
  s.hp = 1e9;
  runSim(1);
  expect(BOSS.act).toBe('roar');
  expect(Math.hypot(s.x - Z.x[i], s.z - Z.z[i])).toBeGreaterThan(ZT[ZTYPE.boss].rad + SOLDIER.rad - 0.05);
});

test('boss: walking through a packed crowd shoves zombies a little, never onto blocked ground', () => {
  freshGame(true);
  const [bx, bz] = freeNear(-30, -30);
  const i = spawnBoss(bx, bz);
  BOSS.roarT = -1e9;
  BOSS.act = 'walk';
  for (let k = 0; k < 80; k++) zSpawn(ZTYPE.walker, ...freeNear(bx + (k % 9) * 0.3 - 1.2, bz + 1 + (k / 9) * 0.4));
  const px = Float64Array.from(Z.x);
  const pz = Float64Array.from(Z.z);
  const pid = Int32Array.from(Z.id);
  let worst = 0;
  runSim(8, () => {
    for (let j = 0; j < Z.n; j++) {
      if (j === i) continue;
      // trees the boss fells crush zombies, and a removed row hands its slot to another zombie
      if (Z.id[j] === pid[j]) worst = Math.max(worst, Math.hypot(Z.x[j] - px[j], Z.z[j] - pz[j]));
      if (blockedAt(Z.x[j], Z.z[j])) worst = 1e9;
      pid[j] = Z.id[j];
      px[j] = Z.x[j];
      pz[j] = Z.z[j];
    }
    return false;
  });
  expect(worst).toBeLessThan(BOSS_DEF.shoveR);
});
