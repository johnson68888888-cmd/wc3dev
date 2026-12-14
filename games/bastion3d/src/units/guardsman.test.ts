// Guardsman (盾卫): a trainable melee front-liner: barracks training, melee blows without projectiles, front of a
// formation, and the taunt that pulls zombies onto it.
import { expect, test } from 'vitest';
import { placeBuilding } from '../buildings/buildings.ts';
import { BDEF } from '../data/buildings.ts';
import { UDEF } from '../data/units.ts';
import { ZOMBIE, ZT, ZTYPE } from '../data/zombies.ts';
import { dummy, findSpot, freeNear, freshGame, openGround, runSim } from '../dev/test-fixtures.ts';
import { command } from '../sim/commands.ts';
import { nearestSoldier } from '../zombies/guard.ts';
import { Z, zSpawn } from '../zombies/zombies.ts';
import { P } from './projectiles.ts';
import { solIndex } from './soldier-grid.ts';
import { SOL, uSpawn } from './units.ts';

const GD = UDEF.guardsman;

test('data: a cheap melee soldier with more hp than the ranged ones, heavy armor and short reach, not a hero', () => {
  expect(GD.melee).toBe(true);
  expect(GD.hero).toBeUndefined();
  expect(GD.armorType).toBe('heavy');
  expect(GD.pop).toBe(1);
  expect(GD.hp).toBeGreaterThan(UDEF.ranger.hp);
  expect(GD.hp).toBeGreaterThan(UDEF.sniper.hp);
  expect(GD.range).toBeLessThan(UDEF.ranger.range);
  expect(GD.taunt).toBeLessThanOrEqual(ZOMBIE.solRange);
  expect(BDEF.barracks.trains).toContain('guardsman');
});

test('the barracks trains it, and it kills a zombie with melee blows only (no projectile)', () => {
  freshGame(true);
  const br = placeBuilding('barracks', ...findSpot('barracks'), true);
  expect(command({ t: 'train', id: br.id, unit: 'guardsman' })).toBe('');
  runSim(GD.bt + 0.5);
  const s = SOL.find((u) => u.alive && u.def.key === 'guardsman');
  expect(s).toBeDefined();
  if (!s) return;
  openGround(s.x, s.z, 6);
  const i = zSpawn(ZTYPE.walker, s.x + GD.range * 0.6, s.z, true);
  Z.hp[i] = Z.mhp[i] = ZT[ZTYPE.walker].hp;
  command({ t: 'order', kind: 'attack', ids: [s.id], x: s.x, z: s.z });
  let shots = 0;
  expect(
    runSim(30, () => {
      shots += P.n;
      return s.kills > 0;
    }),
  ).toBe(true);
  expect(shots).toBe(0);
});

test('a group move puts the guardsman on the front row, ahead of the rangers', () => {
  freshGame(true);
  const [x0, z0] = freeNear(0, 7);
  openGround(x0, z0, 14);
  const ids = [uSpawn('ranger', x0, z0), uSpawn('ranger', x0 + 1, z0), uSpawn('guardsman', x0 - 1, z0)];
  const [tx, tz] = freeNear(x0, z0 - 10);
  command({ t: 'order', kind: 'move', ids: ids.map((u) => u.id), x: tx, z: tz });
  runSim(15);
  const d = (u: (typeof ids)[number]): number => Math.hypot(u.x - tx, u.z - tz);
  expect(d(ids[2])).toBeLessThan(d(ids[0]));
  expect(d(ids[2])).toBeLessThan(d(ids[1]));
});

test('taunt: a zombie picks the guardsman in reach over a nearer ranger, but not one beyond the taunt radius', () => {
  freshGame(true);
  const [x, z] = freeNear(0, 7);
  openGround(x, z, 12);
  const T = GD.taunt ?? 0;
  const ranger = uSpawn('ranger', x, z + 0.5);
  const guard = uSpawn('guardsman', x, z + 1 + T - 0.5);
  const i = dummy(x, z + 1);
  solIndex();
  expect(nearestSoldier(i)).toBe(SOL.indexOf(guard));
  guard.z = z + 1 + T + 0.4;
  solIndex();
  expect(nearestSoldier(i)).toBe(SOL.indexOf(ranger));
});
