// Benchmark scenarios: PROJ_MAX projectiles in flight over the 3000-zombie siege, and every zombie status set on all
// of them. Flight is so slow nothing arrives, so a step times the per-step flight / status paths alone.

import { Z_STATUS } from '../data/status.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { fireProj, P, PROJ_MAX, stepProjs } from '../units/projectiles.ts';
import { zStatusAdd, zStatusStep } from '../zombies/status.ts';
import { Z } from '../zombies/zombies.ts';
import { siege } from './siege-fixture.ts';

const DT = 1 / SIM_HZ;

/** Siege with PROJ_MAX projectiles from the camp's towers, every third one's target already dead (row -1). */
export function projSetup(): void {
  siege();
  for (let k = 0; k < PROJ_MAX; k++) {
    fireProj(k % 2 ? 6 : -6, 5, k % 4 < 2 ? 6 : -6, (k * 5) % Z.n, 10, 'pierce', { spd: 0.01, sound: false });
    if (k % 3 === 0) P.zi[k] = -1;
  }
}

/** One stepProjs call. */
export function projStep(): void {
  stepProjs(DT);
}

/** Siege with every zombie status running on every zombie (a long time, so none ends during a bench). */
export function statusSetup(): void {
  siege();
  for (let i = 0; i < Z.n; i++) for (const k of Z_STATUS) zStatusAdd(i, k, 1e9);
}

/** zStatusStep over every zombie row, as the zombie step calls it per awake zombie. */
export function statusStep(): void {
  for (let i = 0; i < Z.n; i++) zStatusStep(i, DT);
}
