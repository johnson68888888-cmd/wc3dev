// The crowned stag on the real maps: where he stands, what each skill hits and leaves behind, and the save boundary.
import { expect, test } from 'vitest';
import { CROWN_STAG, LORD_RANK } from '../data/lords.ts';
import type { MapSize } from '../data/map.ts';
import { MAP_PRESETS } from '../data/map-presets.ts';
import { STAG_STRIKE } from '../data/stag-beat.ts';
import { BLOOD_THIRST, HORN_RUSH, STAG_CAST, STAG_CASTS, THORN_BLOOM, THORN_TIDE } from '../data/thornwood-skills.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ, simStep } from '../sim/sim.ts';
import { brokenArmor, drainedSpeed, mend } from '../units/ailments.ts';
import { solIndex } from '../units/soldier-grid.ts';
import { uSpawn } from '../units/units.ts';
import { fDist } from '../world/flow.ts';
import { CELL, cellIdx, gBlock } from '../world/grid.ts';
import { zDamage } from '../zombies/zombie-damage.ts';
import { Z, zIndex, zRowOf, zWake } from '../zombies/zombies.ts';
import { reachedAt } from './pact.ts';
import { stagCast, stagHeld, stagStep, strikeAfter } from './stag.ts';

const dt = 1 / SIM_HZ;
const SIZES: readonly MapSize[] = ['large', 'huge'];
function start(size: MapSize = 'large', at = 0) {
  const p = MAP_PRESETS.find((m) => m.id === 'emerald_mesa');
  if (!p) throw Error('missing mesa');
  newGame(1, 1, { ...p.map, size, start: at, spawn: 'center', trees: 'lush', fog: 'off' });
  const c = G.stag;
  if (!c) throw Error(`missing stag ${size} ${at}`);
  const i = zRowOf(c.wild, -1);
  c.x = Z.x[i];
  c.z = Z.z[i];
  return { c, i };
}
/** Runs only his own step, so nothing else moves or hurts anyone. */
function tick(seconds: number): void {
  const c = G.stag;
  if (!c) throw Error('stag missing');
  for (let k = 0; k < Math.round(seconds * SIM_HZ); k++) {
    G.step++;
    G.time += dt;
    solIndex();
    zIndex();
    stagStep(c, dt);
    stagHeld(zRowOf(c.wild, -1));
  }
}
/** Marksmen `ahead` m in front (toward +z) and `side` m to his left. */
const squad = (spots: readonly (readonly [side: number, ahead: number])[]) =>
  spots.map(([side, ahead]) => {
    const c = G.stag;
    const s = uSpawn('ranger', (c?.x ?? 0) + side, (c?.z ?? 0) + ahead);
    s.hp = 5000;
    return s;
  });
/** Makes him look for a skill with the first of `s` as his target. */
function look(s: { x: number; z: number }): boolean {
  solIndex();
  G.step -= G.step % 5;
  return stagCast(s.x, s.z);
}
function clearGround(): void {
  for (let k = 0; k < gBlock.length; k++) if (gBlock[k] === CELL.tree) gBlock[k] = CELL.free;
}

test('every base on the mesa reaches exactly one stag, a small mesa has none', () => {
  for (const size of SIZES)
    for (const at of [0, 1, 2]) {
      const { c, i } = start(size, at);
      expect(Z.rank[i]).toBe(LORD_RANK.stag);
      expect(Z.hp[i]).toBe(CROWN_STAG.hp);
      expect(Z.rank.subarray(0, Z.n).filter((v) => v === LORD_RANK.stag)).toHaveLength(1);
      expect(Number.isFinite(fDist[cellIdx(c.x, c.z)]), `${size} ${at}`).toBe(true);
    }
  expect(() => start('small')).toThrow('missing stag');
});

test('a lone marksman is not worth a skill, a squad round him brings the bloom', () => {
  const { c } = start();
  const one = squad([[0, 3]]);
  expect(look(one[0])).toBe(false);
  const men = squad([
    [2, 0],
    [-2, 1],
    [0, -3],
    [3, 3],
    [1, 4],
  ]);
  const far = squad([[0, THORN_BLOOM.radius + 1]])[0];
  expect(look(one[0])).toBe(true);
  expect(c.cast).toBe(STAG_CAST.bloom);
  tick(strikeAfter(STAG_CAST.bloom) - 0.1);
  expect(men.every((s) => s.hp === 5000)).toBe(true);
  tick(0.2 + THORN_BLOOM.wave);
  const loss = men.map((s) => 5000 - s.hp);
  expect(loss.every((v) => v > 0 && v === loss[0])).toBe(true);
  expect(far.hp).toBe(5000);
  expect(men.every((s) => s.shove > 0 || s.shoveX !== 0 || s.shoveZ !== 0)).toBe(true);
});

test('the tide runs out from him, dazes whom it reaches and keeps its lane after it is out', () => {
  const { c } = start();
  clearGround();
  c.wait[STAG_CAST.bloom] = 99;
  const mid = (THORN_TIDE.near + THORN_TIDE.far) / 2;
  const men = squad([
    [0, THORN_TIDE.near + 0.2],
    [0.4, mid],
    [-0.4, mid],
    [0, THORN_TIDE.far - 0.2],
  ]);
  const beside = squad([[THORN_TIDE.half + 1, mid]])[0];
  expect(look(men[0])).toBe(true);
  expect(c.cast).toBe(STAG_CAST.tide);
  tick(strikeAfter(STAG_CAST.tide) + 0.1);
  expect(men[0].daze).toBeGreaterThan(0);
  expect(men[3].hp).toBe(5000);
  tick(THORN_TIDE.wave);
  expect(men[3].daze).toBeGreaterThan(0);
  expect(men[3].hp).toBeLessThan(5000);
  expect(beside.hp).toBe(5000);
  // the closing antlers at the far end hold longer
  expect(men[3].daze - men[1].daze).toBeGreaterThanOrEqual(THORN_TIDE.bite.daze);
  expect(c.wait[STAG_CAST.tide]).toBeGreaterThan(STAG_CASTS[STAG_CAST.tide].cooldown - 4);
});

test('the charge carries him through the knot, breaks its armour and stops short of a wall', () => {
  const { c, i } = start();
  clearGround();
  c.wait[STAG_CAST.bloom] = c.wait[STAG_CAST.tide] = 99;
  const from = c.z;
  const men = squad([
    [0, 8],
    [0.6, 8.5],
    [-0.6, 9],
  ]);
  expect(look(men[0])).toBe(true);
  expect(c.cast).toBe(STAG_CAST.rush);
  const { run } = c.marks[STAG_CAST.rush];
  tick(HORN_RUSH.warn - 0.05);
  expect(Z.z[i]).toBe(from);
  tick(HORN_RUSH.dash + 0.2);
  expect(Math.hypot(Z.x[i] - c.marks[2].x, Z.z[i] - from)).toBeCloseTo(run, 3);
  expect(men.every((s) => s.hp < 5000 && brokenArmor(s) === STAG_CASTS[STAG_CAST.rush].sunder)).toBe(true);
  tick(1);
  expect(c.cast).toBe(-1);

  const again = start();
  again.c.wait[STAG_CAST.bloom] = again.c.wait[STAG_CAST.tide] = 99;
  const row = squad([
    [0, 8],
    [0.6, 8.5],
    [-0.6, 9],
  ]);
  for (let x = -8; x <= 8; x += 0.5) gBlock[cellIdx(again.c.x + x, again.c.z + 3)] = CELL.tree;
  expect(look(row[0])).toBe(false);
});

test('a stun before the strike stops the skill, the clock of the areas matches their data', () => {
  const { c, i } = start();
  const men = squad([
    [2, 0],
    [-2, 1],
    [0, -3],
    [3, 3],
    [1, 4],
  ]);
  look(men[0]);
  tick(0.3);
  Z.stun[i] = 1;
  tick(3);
  expect(men.every((s) => s.hp === 5000)).toBe(true);
  expect(c.marks[STAG_CAST.bloom].at).toBe(-100);
  expect(reachedAt(STAG_CAST.bloom, 0, THORN_BLOOM.radius, 0)).toBeCloseTo(THORN_BLOOM.wave);
  expect(reachedAt(STAG_CAST.tide, 0, THORN_TIDE.near - 0.1, 0)).toBe(Number.POSITIVE_INFINITY);
  expect(reachedAt(STAG_CAST.rush, HORN_RUSH.half + 0.1, 5, 10)).toBe(Number.POSITIVE_INFINITY);
});

test('his heart slows and halves healing only while he lives and only within reach', () => {
  const { c, i } = start();
  const [near, far] = squad([
    [0, BLOOD_THIRST.radius - 1],
    [0, BLOOD_THIRST.radius + 1],
  ]);
  near.hp = far.hp = 10;
  expect(drainedSpeed(near)).toBe(BLOOD_THIRST.spd);
  expect(drainedSpeed(far)).toBe(1);
  expect(mend(near, 20)).toBe(20 * BLOOD_THIRST.heal);
  expect(mend(far, 20)).toBe(20);
  zDamage(i, 1e6, 'siege');
  tick(0.1);
  expect(c.alive).toBe(false);
  expect(drainedSpeed(near)).toBe(1);
});

test('a match saved in the middle of a skill goes on the same after loading', () => {
  const { c, i } = start();
  zWake(i);
  const men = squad([
    [2, 0],
    [-2, 1],
    [0, -3],
    [3, 3],
    [1, 4],
  ]);
  for (let k = 0; k < 200 && c.cast < 0; k++) simStep(dt);
  expect(c.cast).toBeGreaterThanOrEqual(0);
  for (let k = 0; k < (STAG_STRIKE[c.cast] + 0.25) * SIM_HZ; k++) simStep(dt);
  expect(men.some((s) => s.hp < 5000)).toBe(true);
  const text = saveGame();
  const hash = stateHash();
  for (let k = 0; k < 60; k++) simStep(dt);
  const later = stateHash();
  loadGame(text);
  expect(stateHash()).toBe(hash);
  for (let k = 0; k < 60; k++) simStep(dt);
  expect(stateHash()).toBe(later);
});
