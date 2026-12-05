// Camera shake: an amplitude raised by impacts, decaying over time, turned into a smooth noise offset.
import { noise3 } from './noise.ts';

export interface Shake {
  /** Offset of the last `step`, m: add it to the camera after placing it, subtract before the next placement. */
  readonly off: [number, number, number];
  /** Raises the amplitude to at least `a`. */
  add(a: number): void;
  /** Decays the amplitude by `dt` s and sets `off` from noise at time `t` s; no allocations. */
  step(dt: number, t: number): void;
}

/** `decay`: amplitude e-folding rate (1/s); `freq`: noise speed (1/s); `scale`: offset per unit amplitude, m. */
export function createShake(decay: number, freq: number, scale: number): Shake {
  let amp = 0;
  const off: [number, number, number] = [0, 0, 0];
  return {
    off,
    add(a) {
      amp = Math.max(amp, a);
    },
    step(dt, t) {
      amp *= Math.exp(-dt * decay);
      const k = amp > 1e-3 ? amp * scale : 0;
      const u = t * freq;
      off[0] = noise3(u, 0, 0) * k;
      off[1] = noise3(0, u, 5) * k;
      off[2] = noise3(9, 0, u) * k;
    },
  };
}
