// Upgrade and demolish rules: tower levels keep the damage fraction, wall runs to stone (as money allows), refunds.

import { expect, test } from 'vitest';
import { BLD_RULES } from '../data/building-rules.ts';
import { BDEF } from '../data/buildings.ts';
import { FIRE } from '../data/fire.ts';
import { materialAt } from '../data/material.ts';
import { FIRE_STONE, type LevelDef, UPG, WALL_UP } from '../data/upgrades.ts';
import { ZTYPE } from '../data/zombies.ts';
import { completeStudy, freeNear, freeNearFp, freshGame, openGround, runSim } from '../dev/test-fixtures.ts';
import { bBurning, igniteBuilding } from '../fire/building-fire.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { cellIdx, gFire } from '../world/grid.ts';
import { Z, zSpawn } from '../zombies/zombies.ts';
import { type Building, bDamage, placeBuilding } from './buildings.ts';
import { upgradeInfo } from './upgrade.ts';

const [L2, L3] = UPG.tower as readonly LevelDef[];

test('tower: level 2 costs its upgrade price and takes its stats', () => {
  freshGame();
  const tw = placeBuilding('tower', ...freeNearFp('tower', 6, -6), true);
  const [g0, w0] = [wallet(HUMAN).gold, wallet(HUMAN).wood];
  expect(command({ t: 'upgrade', id: tw.id })).toBe('');
  completeStudy('tower');
  expect([tw.lv, g0 - wallet(HUMAN).gold, w0 - wallet(HUMAN).wood]).toEqual([2, 210, 120]);
  expect([tw.st.dmg, tw.st.range, tw.mhp, tw.hp, tw.st.model]).toEqual([L2.dmg, L2.range, L2.hp, L2.hp, L2.model]);
});

test('tower: an upgrade keeps the damage fraction', () => {
  freshGame();
  const tw = placeBuilding('tower', ...freeNearFp('tower', 6, -6), true);
  bDamage(tw, tw.mhp / 2, 'chaos');
  expect(command({ t: 'upgrade', id: tw.id })).toBe('');
  completeStudy('tower');
  expect([tw.mhp, tw.hp]).toEqual([L2.hp, L2.hp / 2]);
});

test('tower: level 3 hits two targets and is the max level', () => {
  freshGame();
  const tw = placeBuilding('tower', ...freeNearFp('tower', 6, -6), true);
  placeBuilding('barracks', ...freeNearFp('barracks', -8, 6), true);
  command({ t: 'upgrade', id: tw.id });
  completeStudy('tower');
  expect(command({ t: 'upgrade', id: tw.id })).toBe('');
  completeStudy('tower');
  expect([tw.lv, tw.st.multi]).toEqual([3, L3.multi]);
  expect(command({ t: 'upgrade', id: tw.id })).not.toBe('');
  expect(upgradeInfo(tw)).toBeNull();
  Z.n = 0;
  for (let k = 0; k < 2; k++) zSpawn(ZTYPE.walker, ...freeNear(tw.x + 7 + k * 3, tw.z + 1), true);
  const k0 = G.kills;
  runSim(1.3);
  expect(G.kills - k0).toBe(2);
});

test('demolish: refunds only the construction share after shared research', () => {
  freshGame();
  const tw = placeBuilding('tower', ...freeNearFp('tower', 6, -6), true);
  placeBuilding('barracks', ...freeNearFp('barracks', -8, 6), true);
  command({ t: 'upgrade', id: tw.id });
  completeStudy('tower');
  command({ t: 'upgrade', id: tw.id });
  completeStudy('tower');
  wallet(HUMAN).gold = 5000;
  wallet(HUMAN).wood = 5000;
  expect(command({ t: 'demolish', id: tw.id })).toBe('');
  const paid = (k: 'gold' | 'wood'): number => Math.floor(BDEF.tower[k] * BLD_RULES.refund);
  expect([wallet(HUMAN).gold - 5000, wallet(HUMAN).wood - 5000]).toEqual([paid('gold'), paid('wood')]);
  expect(tw.alive).toBe(false);
});

test('walls: a connected palisade run becomes stone, keeping the damage fraction', () => {
  freshGame();
  const run: Building[] = [];
  for (let k = 0; k < 6; k++) run.push(placeBuilding('wall', 6.5 + k, -12.5, true));
  placeBuilding('swall', 12.5, -12.5, true);
  const lone = placeBuilding('wall', 14.5, -12.5, true); // the stone segment ends the run
  bDamage(run[2], BDEF.wall.hp / 2, 'chaos');
  const [g0, w0] = [wallet(HUMAN).gold, wallet(HUMAN).wood];
  expect(command({ t: 'upgrade', id: run[0].id })).toBe('');
  expect(run.map((w) => w.def.key)).toEqual(Array(6).fill('swall'));
  expect(lone.def.key).toBe('wall');
  expect([g0 - wallet(HUMAN).gold, w0 - wallet(HUMAN).wood]).toEqual([6 * WALL_UP.gold, 6 * WALL_UP.wood]);
  expect(run[2].mhp).toBe(BDEF.swall.hp);
  expect(run[2].hp).toBeCloseTo(BDEF.swall.hp / 2, 6);
});

test('walls: short of money, the run upgrades as many segments as it can pay for', () => {
  freshGame();
  const run: Building[] = [];
  for (let k = 0; k < 5; k++) run.push(placeBuilding('wall', 6.5 + k, -12.5, true));
  wallet(HUMAN).gold = WALL_UP.gold * 3;
  wallet(HUMAN).wood = 5000;
  expect(command({ t: 'upgrade', id: run[0].id })).toBe('');
  expect(run.filter((w) => w.def.key === 'swall').length).toBe(3);
  expect(wallet(HUMAN).gold).toBe(0);
});

test('walls: a segment under repair still ends at full stone hp after the upgrade', () => {
  freshGame();
  const w = placeBuilding('wall', 6.5, -12.5, true);
  bDamage(w, BDEF.wall.hp / 2, 'chaos');
  expect(command({ t: 'repair', ids: [w.id] })).toBe('');
  expect(command({ t: 'upgrade', id: w.id })).toBe('');
  runSim(15);
  expect([w.def.key, w.hp, w.rep]).toEqual(['swall', w.mhp, 0]);
});

test('stone manors replace the timber, extinguish fire and release fewer walkers', () => {
  freshGame(true);
  const b = placeBuilding('house', ...freeNearFp('house', 8, 8), true);
  const level = UPG.house?.[0] as LevelDef;
  igniteBuilding(b);
  expect(bBurning(b)).toBe(true);
  expect(command({ t: 'upgrade', id: b.id })).toBe('');
  completeStudy('house');
  expect([b.st.pop, b.st.ig, b.mhp]).toEqual([level.pop, level.ig, level.hp]);
  expect(materialAt(b.def.key, b.lv)).toBe('stone');
  expect(bBurning(b)).toBe(false);
  igniteBuilding(b);
  expect(bBurning(b)).toBe(false);
  const start = G.infected;
  bDamage(b, 1e6, 'chaos');
  expect(G.infected - start).toBe(BLD_RULES.manorZombies);
});
test('an upgraded catapult lights a two metre patch for four seconds on impact', () => {
  freshGame(true);
  openGround(18, 16, 12);
  const b = placeBuilding('catapult', 10, 16, true);
  const level = UPG.catapult?.[0] as LevelDef;
  expect(command({ t: 'upgrade', id: b.id })).toBe('');
  completeStudy('catapult');
  expect([b.st.dmg, b.st.rate, b.st.splash, b.mhp]).toEqual([level.dmg, level.rate, level.splash, level.hp]);
  const i = zSpawn(ZTYPE.fat, 26.5, 16.5);
  Z.hp[i] = Z.mhp[i] = 1e4;
  Z.stun[i] = 10;
  const c = cellIdx(26.5, 16.5);
  expect(runSim(8, () => gFire[c] > 0)).toBe(true);
  expect(gFire[c]).toBeGreaterThanOrEqual(FIRE_STONE.duration / FIRE.tick - 1);
  expect(gFire[c + 1]).toBeGreaterThan(0);
  expect(gFire[c + 3]).toBe(0);
  b.cd = 20;
  runSim(FIRE_STONE.duration);
  expect(gFire[c]).toBe(0);
});
