// Expired personal marks must not accumulate forever, even after the last tower is gone.
import { beforeEach, expect, it } from 'vitest';
import { freshGame } from '../dev/test-fixtures.ts';
import { HUMAN } from '../sim/faction.ts';
import { GUEST } from '../units/guest.ts';
import { uSpawn } from '../units/units.ts';
import { EMBERS, FROST, SEALS } from './marks.ts';
import { REALM } from './realm.ts';
import { clearRoll, stepCourt } from './step.ts';
import { SHELTER } from './weaver.ts';

beforeEach(() => {
  freshGame(true);
  clearRoll();
  REALM.time = 0;
});

it('charges only the shield of the hit soldier, even on the same square as another soldier and a building', () => {
  const a = uSpawn('guardsman', 0, 0);
  const b = uSpawn('guardsman', 0, 0);
  SHELTER.set(a.id, { until: 1, left: 35 });
  SHELTER.set(b.id, { until: 1, left: 20 });
  expect(GUEST.rules.ward(HUMAN, 0, 0, 50)).toBe(50);
  expect(GUEST.rules.ward(HUMAN, 0, 0, 50, b.id)).toBe(30);
  expect(GUEST.rules.ward(HUMAN, 0, 0, 50, a.id)).toBe(15);
});

it('sweeps expired layers only, without discarding refreshed targets or tying expiry to render frames', () => {
  for (let i = 0; i < 12000; i++) {
    FROST.set(i, 0.4);
    EMBERS.set(i, { n: 1, until: 0.49 });
    SEALS.set(i, { n: 2, until: 0.5 });
    SHELTER.set(i, { left: 5, until: 0.01 });
  }
  FROST.set(927, 1);
  SEALS.set(988, { n: 3, until: 0.55 });
  const advance = (dt: number): void =>
    stepCourt(dt, () => {
      throw new Error('expected no casters');
    });
  advance(0.49);
  advance(0.01);
  expect([...FROST.keys()]).toEqual([927]);
  expect([...SEALS.keys()]).toEqual([988]);
  expect(SHELTER.size + EMBERS.size).toBe(0);
  advance(0.51);
  expect(FROST.size + SEALS.size).toBe(0);
});
