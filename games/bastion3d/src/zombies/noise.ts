// Noise: shots, impacts and hero casts this step wake dormant zombies near them (staggered by wakeT, like an alarm).

import { NOISE_CARRY, NOISE_WIND } from '../data/noise-carry.ts';
import { ZOMBIE } from '../data/zombies.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { SR } from '../sim/sim-rng.ts';
import { windAt } from '../weather/wind-sim.ts';
import { Z, ZSTATE, zEach } from './zombies.ts';

const MAX = 64;
const nx = new Float64Array(MAX);
const nz = new Float64Array(MAX);
const nr = new Float64Array(MAX);
// wind at the moment of the noise: direction unit vector × strength
const nwx = new Float64Array(MAX);
const nwz = new Float64Array(MAX);
let n = 0;
/** Noise being visited by noiseWake. */
let cur = 0;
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

// visitor scratch: sleepers alarmed by the current noise, and the first camp among them
const hit = { woke: 0, camp: 0 };
function visit(j: number, d2: number): void {
  if (Z.state[j] !== DORMANT || Z.wakeT[j] > 0) return;
  if (d2 > 0) {
    // cos(angle) × amp = wind · (noise -> zombie) / dist
    const along = (nwx[cur] * (Z.x[j] - nx[cur]) + nwz[cur] * (Z.z[j] - nz[cur])) / Math.sqrt(d2);
    const reach = nr[cur] * Math.max(NOISE_WIND.min, 1 + NOISE_WIND.gain * along);
    if (d2 > reach * reach) return;
  }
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
  if (!n) return;
  // ZS is a step old before zUpdate and may miss a returning guard or a freshly loaded game.
  const first = Z.state.indexOf(DORMANT);
  if (first < 0 || first >= Z.n) {
    noiseClear();
    return;
  }
  for (let k = 0; k < n; k++) {
    hit.woke = 0;
    hit.camp = 0;
    cur = k;
    zEach(nx[k], nz[k], nr[k] * (1 + NOISE_WIND.gain), visit);
    if (hit.camp > 0) EV.emit(E.noiseWake, nx[k], 0, nz[k], hit.woke, hit.camp - 1);
  }
  n = 0;
}
