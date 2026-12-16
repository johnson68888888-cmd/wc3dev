// Isolate travel time from the crosswind covered in proj-wind.test.ts.
import { expect, test, vi } from 'vitest';
import { FIRE_POT } from '../data/firebearer.ts';
import { SOLDIER } from '../data/units.ts';
import { ZTYPE } from '../data/zombies.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { E, EV } from '../sim/events.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { Z, zIndex, zSpawn } from '../zombies/zombies.ts';
import { flightHeight, flightProgress, flightSlope, shownProgress } from './flight.ts';
import { RAY } from './proj-store.ts';
import { fireProj, P, stepProjs } from './projectiles.ts';
import { fieldShot } from './release.ts';
import { uSpawn } from './units.ts';

vi.mock('../weather/wind-sim.ts', () => ({ windAt: () => ({ dir: 0, amp: 0 }) }));

test('ranged shots at eight metres hit on arrival and a partial view step stops at contact', () => {
  const dt = 1 / SIM_HZ;
  for (const shot of [SOLDIER.arrow, SOLDIER.rangerShot, SOLDIER.sniperShot, FIRE_POT.shot]) {
    const steps = Math.ceil((8 + 0.01) / (shot.spd * dt));
    freshGame();
    const z = zSpawn(ZTYPE.fat, 30, 18, false);
    zIndex();
    fireProj(30, 1, 10, z, 1, 'chaos', shot);
    const hp = Z.hp[z];
    for (let k = 1; k < steps; k++) stepProjs(dt);
    expect(Z.hp[z]).toBe(hp);
    expect(P.n, String(shot.spd)).toBe(1);
    expect(flightProgress(P.t[0], P.spd[0], 8, dt)).toBe(1);
    stepProjs(dt);
    expect(P.n).toBe(0);
    expect(Z.hp[z]).toBeLessThan(hp);
  }
});

test('first rendered step begins at release, monotone to the last tick and exact impact', () => {
  for (const shot of [SOLDIER.arrow, SOLDIER.rangerShot, SOLDIER.sniperShot, FIRE_POT.shot]) {
    // A direct hit during the launch step leaves no packed row. Interpolation covers longer shots here.
    const distance = Math.max(8, (1.4 * shot.spd) / SIM_HZ);
    const step = flightProgress(0, shot.spd, distance, 1 / SIM_HZ);
    let prev = 0;
    expect(shownProgress(step, step, 0)).toBe(0);
    for (let t = step; t < 1; t += step)
      for (let j = 0; j <= 3; j++) {
        const f = shownProgress(t, step, j / 3);
        expect(f).toBeGreaterThanOrEqual(prev - 1e-7);
        prev = f;
      }
    expect(prev).toBe(1);
  }
});
test('tip, trail and tangent agree on direct and arcing paths', () => {
  for (const direct of [true, false]) {
    expect(flightHeight(0, 0.4, -0.6, direct)).toBeCloseTo(0);
    expect(flightHeight(1, 0.4, -0.6, direct)).toBeCloseTo(-0.6);
    for (const t of [0, 0.1, 0.6, 0.99]) {
      const dy = (flightHeight(t + 0.0001, 0.4, -0.6, direct) - flightHeight(t, 0.4, -0.6, direct)) / 0.0001;
      expect(flightSlope(t, 0.4, -0.6, direct)).toBeCloseTo(dy, 3);
    }
  }
});

test.each(['sniper', 'ranger'] as const)(
  '%s follows a straight line until impact and preserves both endpoints',
  (key) => {
    const o = fieldShot(key);
    expect(o.spd).toBe(key === 'sniper' ? 300 : 88);
    expect(o.arc).toBe(0);
    for (const distance of [2, 10, 18]) {
      freshGame();
      const s = uSpawn(key, 30, 10);
      const z = zSpawn(ZTYPE.fat, 30, 10 + distance, false);
      zIndex();
      fireProj(30, 1.55, 10, z, 2, 'chaos', o, s.slot);
      const dy = flightHeight(1, P.arc[0], -0.65, true);
      for (let j = 0; j < 12; j++) {
        expect(flightHeight(j / 12, P.arc[0], dy, true)).toBeCloseTo((dy * j) / 12);
        expect(flightSlope(j / 12, P.arc[0], dy, true)).toBeCloseTo(dy);
      }
      const life = Z.hp[z];
      EV.clear();
      const ticks = Math.ceil(((distance + 0.01) * SIM_HZ) / o.spd);
      for (let j = 0; j < ticks; j++) {
        expect(Z.hp[z]).toBe(life);
        stepProjs(1 / SIM_HZ);
      }
      expect(Z.hp[z]).toBeLessThan(life);
      const a = EV.kind.indexOf(E.rayStart);
      expect(a).toBeGreaterThanOrEqual(0);
      expect(EV.v[a]).toBe(Z.id[z]);
      expect(EV.kind[a + 1]).toBe(E.rayEnd);
      expect(EV.id[a + 1]).toBe(key === 'sniper' ? RAY.sniper : RAY.steel);
      expect(EV.v[a + 1]).toBeCloseTo(key === 'sniper' && ticks === 1 ? distance / o.spd : 0, 5);
      expect(EV.z[a]).toBeCloseTo(10);
      expect(EV.z[a + 1]).toBeCloseTo(10 + distance);
    }
  },
);
