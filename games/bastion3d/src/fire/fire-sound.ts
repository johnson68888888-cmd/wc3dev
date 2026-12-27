// Fire crackle from burning cells weighted by distance to the camera, used by the recorded ambient mix.

import { SOUND_SPATIAL } from '../data/view.ts';
import { FIRE_SOUND } from '../data/weather.ts';
import { gFire, gFireWords, HALF, N } from '../world/grid.ts';

const R2 = SOUND_SPATIAL.range * SOUND_SPATIAL.range;

/** 0..1 crackle level at look-at point (tx, tz): 0 with no fire within SOUND_SPATIAL.range, rising with nearer and
 *  more burning cells. */
export function fireLevel(tx: number, tz: number, visible?: (x: number, z: number) => boolean): number {
  let sum = 0;
  for (let w = 0; w < gFireWords.length; w++) {
    if (gFireWords[w] === 0) continue;
    const c0 = w << 2;
    for (let c = c0; c < c0 + 4; c++) {
      if (gFire[c] === 0) continue;
      const x = c % N;
      const dx = x + 0.5 - HALF - tx;
      const dz = (c - x) / N + 0.5 - HALF - tz;
      const d2 = dx * dx + dz * dz;
      if (d2 < R2 && (!visible || visible(dx + tx, dz + tz))) sum += 1 - Math.sqrt(d2 / R2);
    }
  }
  return 1 - Math.exp(-sum * FIRE_SOUND.perCell);
}
