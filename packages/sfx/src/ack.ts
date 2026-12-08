// Unit acknowledgement voice: a few short pitched blips, one voice description per unit kind (data lives in the game).

/** One kind's voice: first blip pitch (Hz) and its glide factor, blip count and length, timbre, brightness. */
export interface AckVoice {
  hz: number;
  /** pitch multiplier reached at the end of each blip (<1 falls, >1 rises) */
  glide: number;
  blips: number;
  /** seconds per blip */
  len: number;
  wave: OscillatorType;
  /** low-pass cutoff, Hz */
  cut: number;
}
/** Minimum gap between two acknowledgements of one unit kind, ms. */
export const ACK_GAP = 250;
export type AckKind = 'select' | 'order';
/** Orders sound brighter and shorter than a selection. */
const ORDER = { pitch: 1.25, len: 0.7 } as const;
const PEAK = 0.22;

/** Schedules the blips from `t` into `out`; every blip steps up a little (a rising greeting). */
export function playAck(c: AudioContext, out: AudioNode, t: number, v: AckVoice, kind: AckKind): void {
  const order = kind === 'order';
  const len = v.len * (order ? ORDER.len : 1);
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = v.cut;
  lp.connect(out);
  for (let i = 0; i < v.blips; i++) {
    const t0 = t + i * len * 1.15;
    const f = v.hz * (order ? ORDER.pitch : 1) * 1.12 ** i;
    const o = c.createOscillator();
    o.type = v.wave;
    o.frequency.setValueAtTime(f, t0);
    o.frequency.exponentialRampToValueAtTime(f * v.glide, t0 + len);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(PEAK, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
    o.connect(g).connect(lp);
    o.start(t0);
    o.stop(t0 + len + 0.02);
  }
}
