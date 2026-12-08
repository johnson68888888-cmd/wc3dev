// Listener-relative placement of one sound: pure math, no audio nodes.

/** Stereo pan (-1 left … 1 right) and gain (0–1) of one placed sound. */
export interface Spot {
  pan: number;
  gain: number;
}

/** Offsets within this share of `range` pan fully to one side. */
const PAN_SPAN = 0.5;

/** Sound at (`dx`, `dz`) from the listener, `dx` along the listener's right: gain falls from 1 (at the listener) to 0
 *  (at `range`, quadratically), pan follows `dx`. */
export function spatial(dx: number, dz: number, range: number): Spot {
  const near = 1 - Math.min(1, Math.hypot(dx, dz) / range);
  return { pan: Math.max(-1, Math.min(1, dx / (range * PAN_SPAN))), gain: near * near };
}

/** The gain + panner nodes of one placed sound, built on first use and feeding `dest`. */
export class Placed {
  private node: GainNode | null = null;
  private readonly spot: Spot;
  constructor(spot: Spot) {
    this.spot = spot;
  }

  input(c: AudioContext, dest: AudioNode): GainNode {
    if (!this.node) {
      const g = c.createGain();
      g.gain.value = this.spot.gain;
      const pan = c.createStereoPanner();
      pan.pan.value = this.spot.pan;
      g.connect(pan).connect(dest);
      this.node = g;
    }
    return this.node;
  }
}
