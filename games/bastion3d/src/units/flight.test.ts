// Isolate travel time from the crosswind covered in proj-wind.test.ts.
import { expect, test, vi } from 'vitest';
import { FIRE_POT } from '../data/firebearer.ts';
import { SOLDIER } from '../data/units.ts';
import { ZTYPE } from '../data/zombies.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { Z, zIndex, zSpawn } from '../zombies/zombies.ts';
import { flightProgress } from './flight.ts';
import { fireProj, P, stepProjs } from './projectiles.ts';

vi.mock('../weather/wind-sim.ts', () => ({ windAt: () => ({ dir: 0, amp: 0 }) }));

test('ranged shots at eight metres hit on arrival and a partial view step stops at contact', () => {
  const dt = 1 / SIM_HZ;
  for (const shot of [SOLDIER.arrow, SOLDIER.sniperShot, FIRE_POT.shot]) {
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
