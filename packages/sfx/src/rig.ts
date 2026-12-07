// Convolution reverb for the music and ambience, from a synthetic impulse.
import { rng } from '@wc3dev/core';

/** Convolution reverb whose impulse is `sec` seconds of decaying, darkening stereo noise (no audio files). */
export function reverb(c: AudioContext, sec: number): ConvolverNode {
  const n = Math.round(c.sampleRate * sec);
  const ir = c.createBuffer(2, n, c.sampleRate);
  const rnd = rng(0x7e3b);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < n; i++) {
      const k = i / n;
      // the low-pass closes as the tail decays, like air absorbing the highs
      lp += (rnd() * 2 - 1 - lp) * (0.9 - 0.75 * k);
      d[i] = lp * (1 - k) ** 2.2;
    }
  }
  const v = c.createConvolver();
  v.buffer = ir;
  return v;
}
