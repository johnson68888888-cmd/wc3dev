// Seamless stereo outdoor wind bed: layered pink/brown gusts through a slowly drifting band-pass.
import { rng } from '@wc3dev/core';
import { fillBrown, fillPink, polish } from './dsp.ts';

const WIND_SEC = 4;

/** Builds a seamless decorrelated stereo pink/brown wind buffer with zero loop-boundary click. */
function windBuffer(c: AudioContext): AudioBuffer {
  const rate = c.sampleRate;
  const len = Math.max(64, Math.round(rate * WIND_SEC));
  const buf = c.createBuffer(2, len, rate);
  const fade = Math.min(Math.floor(len / 4), Math.round(rate * 0.25));
  for (let ch = 0; ch < 2; ch++) {
    const rnd = rng(ch ? 0x7a31 : 0x4c19);
    const pink = new Float32Array(len + fade);
    const brown = new Float32Array(len + fade);
    fillPink(pink, rnd);
    fillBrown(brown, rnd, 0.992);
    const out = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      let s = pink[i] * 0.65 + brown[i] * 0.55;
      if (i < fade) {
        const u = i / fade;
        const tail = pink[len + i] * 0.65 + brown[len + i] * 0.55;
        s = s * u + tail * (1 - u);
      }
      out[i] = s;
    }
    polish(out, rate, 1.0, 0.85);
  }
  return buf;
}

/** Starts the outdoor wind bed into `dest`; runs until the context closes. */
export function startWind(c: AudioContext, _noise: AudioBuffer, dest: AudioNode): void {
  const w = c.createBufferSource();
  w.buffer = windBuffer(c);
  w.loop = true;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 340;
  f.Q.value = 0.55;
  const g = c.createGain();
  g.gain.value = 0.048;
  const lfo = c.createOscillator();
  lfo.frequency.value = 0.085;
  const lg = c.createGain();
  lg.gain.value = 145;
  lfo.connect(lg).connect(f.frequency);
  w.connect(f).connect(g).connect(dest);
  w.start();
  lfo.start();
}
