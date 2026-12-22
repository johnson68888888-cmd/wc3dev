// The actual map, fixed-step combat, faction change, training queues and save boundary of the guardian.

import { expect, test } from 'vitest';
import { placeBuilding } from '../buildings/buildings.ts';
import { trainCancel, trainingList, trainStep } from '../buildings/train.ts';
import {
  CALDERA,
  CALDERA_BLOW,
  CAST_TIME,
  FLAME_AURA,
  FURNACE,
  landing,
  MAGMA_ELITE,
  MOUNTAIN_LORD,
  VOLLEY,
} from '../data/caldera.ts';
import { BEAT } from '../data/caldera-beat.ts';
import { throwShare, UNIT_HEFT } from '../data/heft.ts';
import { PACT } from '../data/lords.ts';
import type { MapSize } from '../data/map.ts';
import { MAP_PRESETS } from '../data/map-presets.ts';
import { ZRANK, ZTYPE } from '../data/zombies.ts';
import { freeNearFp } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { G, wallet } from '../sim/game-state.ts';
import { SIM_HZ, simStep } from '../sim/sim.ts';
import { solIndex } from '../units/soldier-grid.ts';
import { SOL, uDamage, uSpawn } from '../units/units.ts';
import { fDist } from '../world/flow.ts';
import { CAMP, cellIdx } from '../world/grid.ts';
import { zDamage } from '../zombies/zombie-damage.ts';
import { Z, zIndex, zRowOf, zSpawn } from '../zombies/zombies.ts';
import { furnaceStep, openCast } from './combat.ts';

const dt = 1 / SIM_HZ;
function start(size: MapSize = 'large', start = 0) {
  const p = MAP_PRESETS.find((m) => m.id === 'iron_canyon');
  if (!p) throw Error('missing canyon');
  newGame(1, 1, { ...p.map, size, start, spawn: 'center', trees: 'lush', fog: 'off' });
  expect(G.founded).toBe(true);
  const c = G.furnace;
  if (!c) throw Error(`missing guardian ${size} ${start}`);
  const i = zRowOf(c.wild, -1);
  expect(i).toBeGreaterThanOrEqual(0);
  return { c, i, x: Z.x[i], z: Z.z[i] };
}
function tick(seconds: number): void {
  const c = G.furnace;
  if (!c) throw Error('guardian missing');
  solIndex();
  zIndex();
  for (let k = 0; k < Math.round(seconds * SIM_HZ); k++) {
    G.step++;
    furnaceStep(c, dt);
  }
}
test('each canyon base can reach exactly one guardian in dense forest', () => {
  for (const k of [0, 1, 2]) {
    const { x, z, i } = start('small', k);
    expect(Z.rank[i]).toBe(ZRANK.caldera);
    expect(Z.rank.subarray(0, Z.n).filter((v) => v === ZRANK.caldera)).toHaveLength(1);
    expect(Number.isFinite(fDist[cellIdx(x, z)])).toBe(true);
    expect(x).toBeGreaterThan(0);
    expect(z).toBeLessThan(0);
  }
  newGame(1);
  expect(G.furnace).toBeNull();
});
test('leaving interrupts the full second of exposure, save and load retain a partial tick', () => {
  const { x, z } = start();
  const s = uSpawn('guardsman', x, z + FLAME_AURA.radius);
  const hp = s.hp;
  tick(0.75);
  s.z++;
  tick(dt);
  s.z--;
  tick(0.75);
  expect(s.hp).toBe(hp);
  const save = saveGame();
  const hash = stateHash();
  tick(0.25);
  const after = stateHash();
  expect(s.hp).toBeCloseTo(hp - FLAME_AURA.flat - s.def.hp * FLAME_AURA.fraction);
  loadGame(save);
  expect(stateHash()).toBe(hash);
  tick(0.25);
  expect(stateHash()).toBe(after);
});
test('the real unit loop triggers the guardian and a cast survives a save without double hits', () => {
  const { x, z } = start();
  uSpawn('guardsman', x, z + 4);
  for (let k = 0; k < 2 * SIM_HZ && !G.furnace?.spell; k++) simStep(dt);
  expect(G.furnace?.spell).toBe('Fissure');
  const save = saveGame();
  const play = () => {
    for (let k = 0; k < Math.ceil(CAST_TIME.Fissure * SIM_HZ); k++) simStep(dt);
    return stateHash();
  };
  const hash = play();
  loadGame(save);
  expect(play()).toBe(hash);
});
test('the three casts damage at the footprint once and leave the opposite side outside the first two', () => {
  const { x, z, c } = start();
  for (const spell of VOLLEY) {
    const target = uSpawn('guardsman', x, z + 8.5);
    const away = uSpawn('guardsman', x, z - 8.5);
    expect(openCast(x, z, target.x, target.z)).toBe(true);
    expect(c.spell).toBe(spell);
    tick(1);
    expect(target.hp).toBe(target.def.hp);
    tick(CAST_TIME[spell] - 1 + dt);
    expect(target.hp).toBeLessThan(target.def.hp);
    if (spell !== 'Eruption') expect(away.hp).toBe(away.def.hp);
    else expect(away.hp).toBeLessThan(away.def.hp);
    tick(c.wait + dt);
  }
});
test('the stones stun and the great cast throws outwards', () => {
  const { x, z, c } = start();
  const s = uSpawn('guardsman', x, z + 8.5);
  c.next = 1;
  expect(openCast(x, z, s.x, s.z)).toBe(true);
  tick(landing(2) * CAST_TIME.Barrage + dt);
  expect(s.daze).toBeCloseTo(CALDERA_BLOW.stun, 0);
  expect(s.shove).toBe(0);
  tick(CAST_TIME.Barrage + FURNACE.recover);
  s.hp = s.def.hp;
  s.daze = 0;
  expect(openCast(x, z, s.x, s.z)).toBe(true);
  expect(c.spell).toBe('Eruption');
  tick(BEAT.rim + dt);
  expect(s.shoveZ).toBeGreaterThan(0);
  expect(Math.hypot(s.shoveX, s.shoveZ) * 0.3).toBeCloseTo(CALDERA_BLOW.knock * throwShare(UNIT_HEFT[s.def.key]));
  expect(s.daze).toBe(0);
});
function lordAltar() {
  return placeBuilding('lordAltar', ...freeNearFp('lordAltar', CAMP.x + 6, CAMP.z), true);
}
function contract() {
  const { i } = start();
  wallet(HUMAN).gold = 5000;
  G.popCap[HUMAN] = 99;
  const a = lordAltar();
  const b = lordAltar();
  expect(trainingList(a)).not.toContain(CALDERA);
  const train = { t: 'train', unit: CALDERA, id: a.id } as const;
  expect(command(train)).not.toBe('');
  expect(zDamage(i, Z.mhp[i] * 20, 'magic', false, true)).toBe(true);
  expect(G.bossDead).toBe(false);
  expect(trainingList(a)).toEqual(expect.arrayContaining([...PACT]));
  expect(command(train)).toBe('');
  expect(command({ ...train, id: b.id })).not.toBe('');
  trainCancel(a, 0);
  expect(command({ ...train, id: b.id })).toBe('');
  expect(command({ ...train, unit: 'colossus' })).toBe('');
  trainStep(Math.max(MAGMA_ELITE.bt, MOUNTAIN_LORD.bt) + dt);
  expect(command(train)).not.toBe('');
  expect(SOL.some((s) => s.alive && s.def.key === 'colossus')).toBe(true);
  const lord = SOL[G.furnace?.slot ?? -1];
  expect(lord.def.key).toBe(CALDERA);
  return lord;
}
test('the lordAltar contract reverses the aura, excludes bosses and does not stack in other queues', () => {
  const s = contract();
  const normal = zSpawn(ZTYPE.fat, s.x + 3, s.z);
  const father = zSpawn(ZTYPE.fat, s.x - 2, s.z);
  Z.rank[father] = ZRANK.father;
  const king = zSpawn(ZTYPE.boss, s.x + 4, s.z);
  const friend = uSpawn('guardsman', s.x + 1, s.z);
  const before = Z.hp[normal];
  tick(1);
  expect(Z.hp[normal]).toBeCloseTo(before - FLAME_AURA.flat - Z.mhp[normal] * FLAME_AURA.fraction, 3);
  for (const i of [king, father]) expect(Z.hp[i]).toBe(Z.mhp[i]);
  expect(friend.hp).toBe(friend.def.hp);
});

test('a recruited lord stuns and throws the horde but never its bosses', () => {
  const s = contract();
  const { furnace: c } = G;
  if (!c) throw Error('guardian missing');
  const near = (type: Parameters<typeof zSpawn>[0], dx: number) => zSpawn(type, s.x + dx, s.z + 8.5);
  const [foe, king] = [near(ZTYPE.fat, 0), near(ZTYPE.boss, 0.5)];
  Z.hp[foe] = Z.mhp[foe] = Z.hp[king] = Z.mhp[king] = 1e5;
  c.wait = 0;
  c.next = 1;
  expect(openCast(s.x, s.z, Z.x[foe], Z.z[foe])).toBe(true);
  tick(landing(2) * CAST_TIME.Barrage + dt);
  expect(Z.hp[king]).toBeLessThan(1e5);
  expect(Z.stun[foe]).toBeCloseTo(CALDERA_BLOW.stun);
  expect(Z.stun[king]).toBe(0);
  tick(CAST_TIME.Barrage);
  c.next = 2;
  c.wait = 0;
  const [far, still] = [Z.z[foe], Z.z[king]];
  expect(openCast(s.x, s.z, Z.x[foe], Z.z[foe])).toBe(true);
  tick(BEAT.rim + dt);
  expect(Z.z[foe]).toBeGreaterThan(far + 1);
  expect(Z.z[king]).toBe(still);
});

test('recruits keep room at a shared rally point, and a dead caster leaves no burning field', () => {
  const s = contract();
  const elite = SOL.find((o) => o.def.key === 'colossus' && o.alive);
  if (!elite) throw Error('missing elite');
  const [x, z] = freeNearFp('lordAltar', CAMP.x + 6, CAMP.z + 7);
  for (const a of [s, elite]) {
    a.x = x + (a === s ? 0.25 : -0.25);
    a.z = z;
  }
  expect(command({ t: 'halt', kind: 'hold', ids: [s.id, elite.id] })).toBe('');
  for (let k = 0; k < 2 * SIM_HZ; k++) simStep(dt);
  expect(Math.hypot(elite.x - s.x, elite.z - s.z)).toBeGreaterThan(MOUNTAIN_LORD.sc * 0.36);
  const foe = zSpawn(ZTYPE.fat, s.x + 1, s.z + 1);
  const before = Z.hp[foe];
  uDamage(s, s.hp * 2, 'magic', -1, true);
  tick(2);
  expect(Z.hp[foe]).toBe(before);
  expect(G.furnace?.spell).toBeNull();
});
