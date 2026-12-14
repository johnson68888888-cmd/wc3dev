// Projectile rules: an arrow follows its target when the target's row moves, and never hits whoever takes the row;
// a ballista bolt carries the towerBolt chain.

import { expect, test, vi } from 'vitest';
import { HIGH_GROUND } from '../data/damage.ts';
import { SHOTS } from '../data/shots.ts';
import { SOLDIER } from '../data/units.ts';
import { ZTYPE } from '../data/zombies.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { G } from '../sim/game-state.ts';
import { SR } from '../sim/sim-rng.ts';
import { gCorner } from '../world/heights.ts';
import { zKill } from '../zombies/zombie-damage.ts';
import { Z, zIndex, zRemove, zSpawn } from '../zombies/zombies.ts';
import { fireProj, P, type ProjOpts, stepProjs } from './projectiles.ts';

/** Steps projectiles until none is left in flight. */
function land(): void {
  for (let k = 0; k < 100 && P.n > 0; k++) stepProjs(0.05);
}

test('an arrow hits its target after swap-removal moved the target to another row', () => {
  freshGame();
  zSpawn(ZTYPE.walker, 20, 20, false);
  const b = zSpawn(ZTYPE.walker, 30, 20, false);
  const id = Z.id[b];
  fireProj(30, 3, 10, b, 1, 'chaos', SOLDIER.arrow);
  zRemove(0); // the last row (the target) moves to row 0
  land();
  expect(Z.id[0]).toBe(id);
  expect(Z.hp[0]).toBe(Z.mhp[0] - 1);
});

test('an arrow whose target died does not hit the zombie that takes its row', () => {
  freshGame();
  const a = zSpawn(ZTYPE.walker, 30, 20, false);
  fireProj(30, 3, 10, a, 1, 'chaos', SOLDIER.arrow);
  zKill(a);
  zRemove(a);
  zSpawn(ZTYPE.walker, 30, 20, false); // reuses row a, at the arrow's landing spot
  land();
  expect(Z.hp[a]).toBe(Z.mhp[a]);
});

/** Raises the ground under x >= 0 by dy (corner heights), so a shot from there fires downhill at x < 0. */
function raiseEast(dy: number): void {
  const M = Math.sqrt(gCorner.length);
  for (let iz = 0; iz < M; iz++) for (let ix = 0; ix < M; ix++) gCorner[iz * M + ix] = ix >= M / 2 ? dy : 0;
}

function shotDamage(fromX: number, toX: number): number {
  const z = zSpawn(ZTYPE.walker, toX, 0, false);
  fireProj(fromX, 1, 0, z, 10, 'chaos', SOLDIER.arrow);
  land();
  return Z.mhp[z] - Z.hp[z];
}

test('high ground: shots from above deal a bonus, from below a penalty, level ground is unchanged', () => {
  freshGame();
  raiseEast(0);
  const flat = shotDamage(30, -30);
  raiseEast(HIGH_GROUND.diff + 1);
  expect(shotDamage(30, -30)).toBeCloseTo(flat * (1 + HIGH_GROUND.bonus));
  expect(shotDamage(-30, 30)).toBeCloseTo(flat * (1 - HIGH_GROUND.penalty));
  expect(shotDamage(30, 40)).toBeCloseTo(flat);
});

/** Fires a building's ballista bolt (or catapult stone) at a walker with two more walkers 3 m beyond it, the
 *  towerBolt boon on and its roll always passing; returns the damage the two bystanders took. */
function boltChain(opts: ProjOpts, heroPower: number): number {
  freshGame();
  G.boons.towerBolt = 1;
  G.boons.heroPower = heroPower;
  const t = zSpawn(ZTYPE.walker, 30, 0, false);
  const a = zSpawn(ZTYPE.walker, 33, 0, false);
  const b = zSpawn(ZTYPE.walker, 30, 3, false);
  zIndex();
  const roll = vi.spyOn(SR, 'boons').mockReturnValue(0);
  fireProj(0, 2, 0, t, 1, 'siege', { ...opts, splash: 0.5 });
  land();
  roll.mockRestore();
  return Z.mhp[a] - Z.hp[a] + Z.mhp[b] - Z.hp[b];
}

test('towerBolt: a ballista bolt chains lightning as plain tower damage (no heroPower); a stone never chains', () => {
  const plain = boltChain(SHOTS.bolt, 0);
  expect(plain).toBeGreaterThan(0);
  expect(boltChain(SHOTS.bolt, 2)).toBeCloseTo(plain);
  expect(boltChain(SHOTS.stone, 0)).toBe(0);
});
