// Weight and the ring of shields: who gives way to whom, what the shields keep out, and that the hero stands firm.
import { hypot } from '@wc3dev/core';
import { expect, test } from 'vitest';
import { CROWD_STATS } from '../data/foe-stats.ts';
import { HEFTS, throwShare, UNIT_HEFT, YIELD } from '../data/heft.ts';
import { HEROES } from '../data/hero.ts';
import { SHIELD_RING } from '../data/shield-ring.ts';
import { ZT, ZTYPE } from '../data/zombies.ts';
import { dummy, openGround, runSim, withHero } from '../dev/test-fixtures.ts';
import { G } from '../sim/game-state.ts';
import { shoveSoldier } from '../units/ailments.ts';
import type { Soldier } from '../units/units.ts';
import { Z, type ZType } from '../zombies/zombies.ts';
import { ironCast } from './iron-skills.ts';

/** The iron guard on open ground, away from the buildings. */
function iron(): Soldier {
  const s = withHero(HEROES.iron.unit).hero;
  openGround(s.x, s.z + 24, 12);
  s.z += 24;
  s.postX = s.x;
  s.postZ = s.z;
  s.vx = s.vz = 0;
  s.path = null;
  s.order.kind = 'hold';
  return s;
}
/** `n` awake zombies in a ring `d` m from the hero. */
function crowd(s: Soldier, n: number, d: number, type: ZType = ZTYPE.walker): number[] {
  return Array.from({ length: n }, (_, k) => {
    const a = (k / n) * Math.PI * 2;
    return dummy(s.x + Math.sin(a) * d, s.z + Math.cos(a) * d, type);
  });
}
const gap = (s: Soldier, i: number): number => hypot(Z.x[i] - s.x, Z.z[i] - s.z) - ZT[Z.type[i]].rad;

test('two bodies share the room by weight; four times the weight does not budge', () => {
  const walker = CROWD_STATS.walker.heft;
  expect(YIELD[UNIT_HEFT.ranger * HEFTS + walker]).toBe(0.5);
  expect(YIELD[UNIT_HEFT.hero * HEFTS + walker]).toBeLessThan(0.5);
  expect(YIELD[UNIT_HEFT.iron * HEFTS + walker]).toBe(0);
  expect(YIELD[UNIT_HEFT.iron * HEFTS + CROWD_STATS.fat.heft]).toBeGreaterThan(0.3);
  expect(YIELD[UNIT_HEFT.iron * HEFTS + CROWD_STATS.boss.heft]).toBe(1);
  expect(throwShare(UNIT_HEFT.iron)).toBeLessThan(throwShare(UNIT_HEFT.hero));
});

test('a crowd of small zombies does not move the iron guard', () => {
  const s = iron();
  const { x, z } = s;
  crowd(s, 14, 0.5);
  runSim(1);
  expect(hypot(s.x - x, s.z - z)).toBeLessThan(0.15);
});

test.each(['bulwark', 'unbowed'] as const)('%s throws the small out, stops the heavy and lets nobody in', (key) => {
  const s = iron();
  const { x, z } = s;
  G.hero.skills[key] = 1;
  const small = crowd(s, 10, 0.9);
  const fat = crowd(s, 3, 1.4, ZTYPE.fat);
  ironCast(key, s, 1);
  const { out, throw: far } = SHIELD_RING[key];
  runSim(SHIELD_RING.land + SHIELD_RING.blast + 0.05);
  for (const i of small) expect(gap(s, i)).toBeGreaterThan(out + far * 0.8);
  runSim(1.8);
  for (const i of [...small, ...fat]) expect(gap(s, i)).toBeGreaterThan(out - 0.12);
  shoveSoldier(s, 1, 0, 3);
  const hp = s.hp;
  runSim(0.6);
  // rooted, yet the zombies outside still wear him down through the shields (unbowed takes nothing)
  expect(hypot(s.x - x, s.z - z)).toBeLessThan(0.05);
  if (key === 'bulwark') expect(s.hp).toBeLessThan(hp);
});
