// Render interpolation: after a step every zombie and soldier remembers its pose from before the step.
import { expect, test } from 'vitest';
import { siege } from '../dev/siege-fixture.ts';
import { SOL } from '../units/units.ts';
import { zDamage } from '../zombies/zombie-damage.ts';
import { Z } from '../zombies/zombies.ts';
import { EV } from './events.ts';
import { SIM_HZ, simStep } from './sim.ts';

/** Pose of every zombie and soldier by id: the current one, or the remembered previous-step one. */
function poses(prev: boolean): Map<string, string> {
  const out = new Map<string, string>();
  for (let k = 0; k < Z.n; k++) {
    const p = prev ? [Z.px[k], Z.pz[k], Z.pyaw[k], Z.pph[k]] : [Z.x[k], Z.z[k], Z.yaw[k], Z.ph[k]];
    out.set(`zombie ${Z.id[k]}`, `${p}`);
  }
  for (const s of SOL) out.set(`soldier ${s.id}`, `${prev ? [s.px, s.pz, s.pyaw, s.pph] : [s.x, s.z, s.yaw, s.ph]}`);
  return out;
}

// one `expect` per run, not per zombie and step: 240k matcher calls were most of the test's time
test('previous-step poses follow their zombie through removals and survive for soldiers', () => {
  siege();
  for (let i = 0; i < 2 * SIM_HZ; i++) simStep(1 / SIM_HZ);
  for (let i = 0; i < Z.n; i += 7) zDamage(i, 1e6, 'chaos'); // corpses are removed later, moving other zombies' slots
  const bad: string[] = [];
  for (let i = 0; i < 4 * SIM_HZ; i++) {
    const before = poses(false);
    simStep(1 / SIM_HZ);
    EV.clear();
    for (const [who, p] of poses(true)) if (before.has(who) && before.get(who) !== p) bad.push(`step ${i} ${who}`);
  }
  expect(bad.slice(0, 5)).toEqual([]);
});
