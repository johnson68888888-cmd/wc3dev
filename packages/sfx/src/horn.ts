// The wave horn: detuned low saws swelling through a low-pass.
import { HORN } from './sfx-data.ts';
import type { Track } from './voices.ts';

/** `out` is the shared 900 Hz low-pass. */
export function playHorn(c: AudioContext, out: AudioNode, t: number, track: Track): void {
  for (const [f0, v] of HORN) {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0 * 0.94, t);
    o.frequency.linearRampToValueAtTime(f0, t + 0.3);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 0.3);
    g.gain.setValueAtTime(v, t + 1.8);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
    o.connect(g).connect(out);
    track(o);
    o.start(t);
    o.stop(t + 2.7);
  }
}
