// Noise: shots, impacts and hero casts this step wake dormant zombies near them (staggered by wakeT, like an alarm).

import { NOISE_CARRY } from './data/noise-carry.ts';
import { ZOMBIE } from './data/zombies.ts';
import { E, EV } from './events.ts';
import { G } from './game-state.ts';
import { SR } from './sim-rng.ts';
import { Z, ZSTATE, zEach } from './zombies.ts';

const MAX = 64;
const nx = new Float64Array(MAX);
const nz = new Float64Array(MAX);
const nr = new Float64Array(MAX);
let n = 0;
const { dormant: DORMANT } = ZSTATE;

/** Records a noise at (x, z) of loudness `loud` (× ZOMBIE.noiseR m, × weather and night carry); zUpdate wakes the
 *  sleepers it reaches. */
export function noiseAt(x: number, z: number, loud: number): void {
  if (n >= MAX) return;
  nx[n] = x;
  nz[n] = z;
  const w = G.map.weather;
  const carry = (w === 'clear' ? 1 : NOISE_CARRY[w]) * (G.night ? NOISE_CARRY.night : 1);
  nr[n] = ZOMBIE.noiseR * loud * carry;
  n++;
}

// visitor scratch: sleepers alarmed by the current noise, and the first camp among them
const hit = { woke: 0, camp: 0 };
function visit(j: number): void {
  if (Z.state[j] !== DORMANT || Z.wakeT[j] > 0) return;
  Z.wakeT[j] = ZOMBIE.alarmMin + SR.zombies() * ZOMBIE.alarmRand;
  hit.woke++;
  if (hit.camp === 0) hit.camp = Z.camp[j];
}

/** Drops pending noises (a new game). */
export function noiseClear(): void {
  n = 0;
}

/** Alarms the dormant zombies within reach of each noise made since the last call, then forgets the noises. */
export function noiseWake(): void {
  for (let k = 0; k < n; k++) {
    hit.woke = 0;
    hit.camp = 0;
    zEach(nx[k], nz[k], nr[k], visit);
    if (hit.camp > 0) EV.emit(E.noiseWake, nx[k], 0, nz[k], hit.woke, hit.camp - 1);
  }
  n = 0;
}
