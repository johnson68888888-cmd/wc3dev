// Noise: shots, impacts and hero casts this step wake dormant zombies near them (staggered by wakeT, like an alarm).

import { NOISE_CARRY, NOISE_WIND } from '../data/noise-carry.ts';
import { ZOMBIE } from '../data/zombies.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { SR } from '../sim/sim-rng.ts';
import { windAt } from '../weather/wind-sim.ts';
import { Z, ZSTATE, zGather, zHitD2, zHits } from './zombies.ts';

const MAX = 64;
const nx = new Float64Array(MAX);
const nz = new Float64Array(MAX);
const nr = new Float64Array(MAX);
// wind at the moment of the noise: direction unit vector × strength
const nwx = new Float64Array(MAX);
const nwz = new Float64Array(MAX);
let n = 0;
const { dormant: DORMANT } = ZSTATE;

/** Records a noise at (x, z) of loudness `loud` (× ZOMBIE.noiseR m, × weather and night carry, stretched downwind and
 *  shrunk upwind by the wind now); zUpdate wakes the sleepers it reaches. */
export function noiseAt(x: number, z: number, loud: number): void {
  if (n >= MAX) return;
  nx[n] = x;
  nz[n] = z;
  const w = G.map.weather;
  const carry = (w === 'clear' ? 1 : NOISE_CARRY[w]) * (G.night ? NOISE_CARRY.night : 1);
  nr[n] = ZOMBIE.noiseR * loud * carry;
  const wind = windAt(G.time);
  nwx[n] = Math.cos(wind.dir) * wind.amp;
  nwz[n] = Math.sin(wind.dir) * wind.amp;
  n++;
}

// Read distances in place. A visitor boxes one double per nearby zombie, most of which are already awake.
function alarm(k: number): void {
  const count = zGather(nx[k], nz[k], nr[k] * (1 + NOISE_WIND.gain));
  const rows = zHits();
  const distances = zHitD2();
  let woke = 0;
  let camp = 0;
  for (let at = 0; at < count; at++) {
    const j = rows[at];
    if (Z.state[j] !== DORMANT || Z.wakeT[j] > 0) continue;
    const d2 = distances[at];
    if (d2 > 0) {
      // cos(angle) × amp = wind · (noise -> zombie) / dist
      const along = (nwx[k] * (Z.x[j] - nx[k]) + nwz[k] * (Z.z[j] - nz[k])) / Math.sqrt(d2);
      const reach = nr[k] * Math.max(NOISE_WIND.min, 1 + NOISE_WIND.gain * along);
      if (d2 > reach * reach) continue;
    }
    Z.wakeT[j] = ZOMBIE.alarmMin + SR.zombies() * ZOMBIE.alarmRand;
    woke++;
    if (camp === 0) camp = Z.camp[j];
  }
  if (camp > 0) EV.emit(E.noiseWake, nx[k], 0, nz[k], woke, camp - 1);
}

/** Drops pending noises (a new game). */
export function noiseClear(): void {
  n = 0;
}

/** Alarms the dormant zombies within reach of each noise made since the last call, then forgets the noises. */
export function noiseWake(): void {
  if (!n) return;
  // ZS is a step old before zUpdate and may miss a returning guard.
  const first = Z.state.indexOf(DORMANT);
  if (first < 0 || first >= Z.n) {
    noiseClear();
    return;
  }
  for (let k = 0; k < n; k++) alarm(k);
  n = 0;
}
