// Render interpolation: after a step every zombie and soldier remembers its pose from before the step.
import { expect, test } from 'vitest';
import { EV } from './events.ts';
import { SIM_HZ, simStep } from './sim.ts';
import { siege } from './siege-fixture.ts';
import { SOL } from './units.ts';
import { Z, zDamage } from './zombies.ts';

test('previous-step poses follow their zombie through removals and survive for soldiers', () => {
  siege();
  for (let i = 0; i < 2 * SIM_HZ; i++) simStep(1 / SIM_HZ);
  for (let i = 0; i < Z.n; i += 7) zDamage(i, 1e6); // corpses are removed later, moving other zombies' slots
  for (let i = 0; i < 4 * SIM_HZ; i++) {
    const before = new Map<number, number[]>();
    for (let k = 0; k < Z.n; k++) before.set(Z.id[k], [Z.x[k], Z.z[k], Z.yaw[k], Z.ph[k]]);
    const sol = SOL.map((s) => [s.x, s.z, s.yaw, s.ph]);
    simStep(1 / SIM_HZ);
    EV.clear();
    for (let k = 0; k < Z.n; k++) {
      const b = before.get(Z.id[k]);
      if (b) expect([Z.px[k], Z.pz[k], Z.pyaw[k], Z.pph[k]]).toEqual(b);
    }
    for (const [k, s] of SOL.entries()) if (sol[k]) expect([s.px, s.pz, s.pyaw, s.pph]).toEqual(sol[k]);
  }
});
