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

/** Pan steps across -1…1 (9 values) and gain steps over the linear distance falloff (6 levels, squared back). */
export const PAN_STEPS = 4;
export const GAIN_STEPS = 6;

/** A spot snapped to the bucket grid: `key` names the bucket, `pan` / `gain` are its exact values. */
export interface Bucket extends Spot {
  key: string;
}

/** Snaps `spot` to its bucket: pan to 1/4 steps, gain in the distance domain (`sqrt`) to 1/6 steps (at least one). */
export function quantize(spot: Spot): Bucket {
  const p = Math.round(Math.max(-1, Math.min(1, spot.pan)) * PAN_STEPS);
  const g = Math.max(1, Math.round(Math.sqrt(Math.max(0, spot.gain)) * GAIN_STEPS));
  return { key: `${p}:${g}`, pan: p / PAN_STEPS + 0, gain: (g / GAIN_STEPS) ** 2 }; // + 0: no -0
}

/** One persistent gain + panner pair per bucket (built on first use), feeding the same `dest` for the whole context. */
export class SpotBuses {
  private readonly nodes = new Map<string, GainNode>();

  input(c: AudioContext, dest: AudioNode, b: Bucket): GainNode {
    let g = this.nodes.get(b.key);
    if (!g) {
      g = c.createGain();
      g.gain.value = b.gain;
      const pan = c.createStereoPanner();
      pan.pan.value = b.pan;
      g.connect(pan).connect(dest);
      this.nodes.set(b.key, g);
    }
    return g;
  }
}
