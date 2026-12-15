// Combat rules: towers, ballista, soldiers, dormant waking (path distance, alarm), infection, training, rally, defeat.
import { expect, test } from 'vitest';
import { BLD, bDestroy, placeBuilding } from '../buildings/buildings.ts';
import { trainStep } from '../buildings/train.ts';
import { BLD_RULES } from '../data/building-rules.ts';
import { BDEF } from '../data/buildings.ts';
import { START_RANGERS } from '../data/game.ts';
import { UDEF } from '../data/units.ts';
import { ZOMBIE, ZT, ZTYPE } from '../data/zombies.ts';
import { findSpot, freeNear, freshGame, runSim } from '../dev/test-fixtures.ts';
import { popUsed, SOL, uSpawn } from '../units/units.ts';
import { fDist } from '../world/flow.ts';
import { cellIdx } from '../world/grid.ts';
import { zDamage } from '../zombies/zombie-damage.ts';
import { Z, zSpawn } from '../zombies/zombies.ts';
import { command } from './commands.ts';
import { HUMAN } from './faction.ts';
import { G, wallet } from './game-state.ts';
import { why } from './reason.ts';

test('tower: shoots a walker in range', () => {
  freshGame();
  placeBuilding('tower', 9, 0, true);
  zSpawn(ZTYPE.walker, ...freeNear(9, 12), true);
  expect(runSim(12, () => G.kills >= 1)).toBe(true);
});

test('dormant: a far pack sleeps; hitting one wakes the rest', () => {
  freshGame();
  for (let k = 0; k < 5; k++) zSpawn(ZTYPE.walker, ...freeNear(40 + k * 0.6, 40), false);
  runSim(2);
  expect([...Z.state.slice(0, 5)]).toEqual([0, 0, 0, 0, 0]);
  zDamage(0, 1, 'chaos');
  runSim(2.5);
  expect([...Z.state.slice(0, 5)]).toEqual([1, 1, 1, 1, 1]);
});

test('dormant: a sleeper wakes when its path to a building gets shorter than wakeFlow', () => {
  freshGame(true);
  /** A free spot east (dir 1) or west (-1) of the command centre whose flow distance lies in (lo, hi). */
  const spot = (dir: number, lo: number, hi: number): [number, number] => {
    for (let dx = 2; dx < 60; dx += 0.5) {
      const p = freeNear(dir * dx, 0);
      const f = fDist[cellIdx(...p)];
      if (f > lo && f < hi) return p;
    }
    throw new Error(`no spot with flow distance in (${lo}, ${hi})`);
  };
  // on opposite sides, beyond the alarm radius of each other
  const near = zSpawn(ZTYPE.walker, ...spot(1, ZOMBIE.wakeFlow - 3, ZOMBIE.wakeFlow), false);
  const far = zSpawn(ZTYPE.walker, ...spot(-1, ZOMBIE.wakeFlow + 1, ZOMBIE.wakeFlow + 4), false);
  runSim(3);
  expect([Z.state[near], Z.state[far]]).toEqual([1, 0]);
});

test('infection: a killed soldier rises as a walker', () => {
  freshGame();
  const s = SOL[0];
  s.hp = 1;
  for (const o of SOL) if (o !== s) o.alive = false;
  command({ t: 'halt', kind: 'hold', ids: [s.id] }); // on stop it would flee
  zSpawn(ZTYPE.walker, s.x + 0.6, s.z, true);
  runSim(6, () => G.infected >= 1);
  expect([G.infected, s.alive]).toEqual([1, false]);
  expect(Z.n).toBeGreaterThanOrEqual(2);
});

test('infection: a destroyed house releases houseZombies walkers', () => {
  freshGame();
  const h = placeBuilding('house', ...findSpot('house'), true);
  const n0 = Z.n;
  bDestroy(h);
  expect([Z.n - n0, G.infected]).toEqual([BLD_RULES.houseZombies, BLD_RULES.houseZombies]);
});

test('soldiers: 4 rangers kill 6 walkers', () => {
  freshGame();
  for (let k = 0; k < 6; k++) zSpawn(ZTYPE.walker, ...freeNear(-2 + k * 0.8, 16), true);
  expect(runSim(20, () => G.kills >= 6)).toBe(true);
});

test('barracks: trains a ranger in its train time; population caps at the command centre pop', () => {
  freshGame();
  const br = placeBuilding('barracks', ...findSpot('barracks'), true);
  const g0 = wallet(HUMAN).gold;
  expect(command({ t: 'train', id: br.id, unit: 'ranger' })).toBe('');
  expect(wallet(HUMAN).gold).toBe(g0 - UDEF.ranger.gold);
  runSim(UDEF.ranger.bt + 0.5);
  expect(SOL.filter((u) => u.alive).length).toBe(START_RANGERS + 1);
  for (let k = START_RANGERS + 1; k < BDEF.cc.pop; k++) command({ t: 'train', id: br.id, unit: 'ranger' });
  expect(command({ t: 'train', id: br.id, unit: 'ranger' })).not.toBe('');
  expect(popUsed(HUMAN)).toBe(BDEF.cc.pop);
});

test('barracks: a queue carries the step overshoot, so two rangers take twice the train time at any step size', () => {
  freshGame();
  const br = placeBuilding('barracks', ...findSpot('barracks'), true);
  command({ t: 'train', id: br.id, unit: 'ranger' });
  command({ t: 'train', id: br.id, unit: 'ranger' });
  const n0 = SOL.length;
  // 35 steps cover 2.03 × bt; dropping the overshoot would need 2 × 18
  for (let k = 0; k < 35; k++) trainStep(UDEF.ranger.bt / 17.2);
  expect(SOL.length - n0).toBe(2);
});

test('rally: a trained soldier walks to the barracks rally point; only barracks take one', () => {
  freshGame();
  const br = placeBuilding('barracks', ...findSpot('barracks'), true);
  expect(command({ t: 'rally', id: BLD[0].id, x: 0, z: 0 })).not.toBe('');
  const [rx, rz] = freeNear(br.x + 8, br.z);
  expect(command({ t: 'rally', id: br.id, x: rx, z: rz })).toBe('');
  command({ t: 'train', id: br.id, unit: 'ranger' });
  runSim(16);
  const u = SOL.at(-1);
  expect(Math.hypot((u?.x ?? 0) - rx, (u?.z ?? 0) - rz)).toBeLessThan(1.5);
});

test('rally onto a friendly unit: live position, stored point once it dies', () => {
  freshGame();
  const br = placeBuilding('barracks', ...findSpot('barracks'), true);
  const [fx, fz] = freeNear(br.x + 8, br.z);
  const [px, pz] = freeNear(br.x - 8, br.z);
  const lead = uSpawn('ranger', fx, fz);
  expect(command({ t: 'rally', id: br.id, x: px, z: pz, unit: 9999 as typeof lead.id })).toBe(why('targetGone'));
  expect(command({ t: 'rally', id: br.id, x: px, z: pz, unit: lead.id })).toBe('');
  const [mx, mz] = freeNear(br.x + 8, br.z + 6);
  lead.x = mx;
  lead.z = mz;
  command({ t: 'train', id: br.id, unit: 'ranger' });
  runSim(16);
  expect([SOL.at(-1)?.order.x, SOL.at(-1)?.order.z]).toEqual([mx, mz]);
  lead.alive = false;
  command({ t: 'train', id: br.id, unit: 'ranger' });
  runSim(16);
  const newest = SOL.reduce((a, u) => (u.id > a.id ? u : a));
  expect([newest.order.x, newest.order.z]).toEqual([px, pz]);
  expect(command({ t: 'rally', id: br.id, x: fx, z: fz })).toBe('');
  expect(br.rallyUnit).toBeNull();
});

test('defeat: losing the command centre ends the game', () => {
  freshGame();
  expect(command({ t: 'demolish', id: BLD[0].id })).not.toBe('');
  bDestroy(BLD[0]);
  expect([G.over, G.won]).toEqual([true, false]);
});

test('ballista: one bolt hurts every walker of a tight pack', () => {
  freshGame(true);
  placeBuilding('ballista', 0, 9, true);
  const pack = [0, 1, 2].map((k) => zSpawn(ZTYPE.walker, ...freeNear(-0.6 + k * 0.6, 9 + 16), false));
  const hurt = () => pack.filter((i) => Z.hp[i] < ZT[ZTYPE.walker].hp).length;
  expect(runSim(BDEF.ballista.rate + 3, () => hurt() > 0)).toBe(true);
  expect(hurt()).toBe(3);
});

test('sniper: one shot kills a walker', () => {
  freshGame(true);
  uSpawn('sniper', 0, 4);
  const i = zSpawn(ZTYPE.walker, ...freeNear(0, 4 + UDEF.sniper.range - 2), false);
  expect(runSim(UDEF.sniper.rate + 3, () => Z.hp[i] < ZT[ZTYPE.walker].hp)).toBe(true);
  expect(G.kills).toBe(1);
});
