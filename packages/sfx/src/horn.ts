// The wave horn: detuned low saws swelling through a low-pass.
import { HORN } from './sfx-data.ts';

export function playHorn(c: AudioContext, out: AudioNode, t: number): void {
  for (const [f0, v] of HORN) {
    const o = c.createOscillator();
    const lp = c.createBiquadFilter();
    const g = c.createGain();
    o.type = 'sawtooth';
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    o.frequency.setValueAtTime(f0 * 0.94, t);
    o.frequency.linearRampToValueAtTime(f0, t + 0.3);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 0.3);
    g.gain.setValueAtTime(v, t + 1.8);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
    o.connect(lp).connect(g).connect(out);
    o.start(t);
    o.stop(t + 2.7);
  }
}
