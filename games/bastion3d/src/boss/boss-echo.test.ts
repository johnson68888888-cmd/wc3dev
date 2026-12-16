// One ring on the second crossing, independent of tick length, without hitting the safe centre twice.
import { expect, test } from 'vitest';
import { BOSS_PHASE as BP, BOSS_DEF as D, ZTYPE } from '../data/zombies.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { uSpawn } from '../units/units.ts';
import { Z, zId, zSpawn } from '../zombies/zombies.ts';
import { bossStep } from './boss.ts';
import { BOSS, bossPlay } from './boss-state.ts';

test.each([1, 2, 3])('phase %i slam tests the rim once at the delayed impact, not during the warning', (phase) => {
  freshGame(true);
  const i = zSpawn(ZTYPE.boss, 0, 9);
  G.bossId = zId(i);
  Z.yaw[i] = 0;
  BOSS.phase = phase;
  bossPlay('attack');
  const z = 9 + D.reach;
  const near = uSpawn('guardsman', 0, z);
  const ring = uSpawn('guardsman', (D.impactR + BP.echoR) * 0.5, z);
  const outside = uSpawn('guardsman', BP.echoR + 0.1, z);
  const before = ring.hp;
  bossStep(i, D.impactAt);
  const inner = near.hp;
  expect(inner).toBeLessThan(before);
  expect(ring.hp).toBe(before);
  EV.clear();
  bossStep(i, BP.echoAt - D.impactAt - 0.01);
  expect(ring.hp).toBe(before);
  bossStep(i, 0.04);
  bossStep(i, 0.08);
  expect(near.hp).toBe(inner);
  expect(outside.hp).toBe(before);
  expect(ring.hp < before).toBe(phase >= 2);
  expect(Array.from(EV.kind.slice(0, EV.n)).filter((k) => k === E.bossEcho)).toHaveLength(phase >= 2 ? 1 : 0);
});
