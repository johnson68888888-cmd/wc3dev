// Camera shake: an amplitude raised by impacts, decaying over time, turned into a smooth noise offset.
import { noise3 } from './noise.ts';

export interface Shake {
  /** Offset of the last `step`, m: add it to the camera after placing it, subtract before the next placement. */
  readonly off: [number, number, number];
  /** False when the last `step` left `off` at exactly zero (amplitude at rest): callers can skip applying it. */
  readonly active: boolean;
  /** Raises the amplitude to at least `a`. */
  add(a: number): void;
  /** Decays the amplitude by `dt` s and sets `off` from noise at time `t` s; no allocations. */
  step(dt: number, t: number): void;
}

/** `decay`: amplitude e-folding rate (1/s); `freq`: noise speed (1/s); `scale`: offset per unit amplitude, m. */
export function createShake(decay: number, freq: number, scale: number): Shake {
  let amp = 0;
  const off: [number, number, number] = [0, 0, 0];
  const self = {
    off,
    active: false,
    add(a: number) {
      amp = Math.max(amp, a);
    },
    step(dt: number, t: number) {
      amp *= Math.exp(-dt * decay);
      if (amp <= 1e-3) {
        off[0] = off[1] = off[2] = 0;
        self.active = false;
        return;
      }
      const k = amp * scale;
      const u = t * freq;
      off[0] = noise3(u, 0, 0) * k;
      off[1] = noise3(0, u, 5) * k;
      off[2] = noise3(9, 0, u) * k;
      self.active = true;
    },
  };
  return self;
}
