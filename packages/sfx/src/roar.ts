// The boss roar: detuned saws and noise through a tanh distortion and a sweeping low-pass.
import { ROAR_CURVE, ROAR_DUR, ROAR_VOICES } from './sfx-data.ts';

/** Starts a source at `t` for `ROAR_DUR` (and counts it against the voice cap). */
export type Begin = (src: AudioScheduledSourceNode, t: number, dur: number) => void;

function lowpass(c: AudioContext, freq: number, q: number): BiquadFilterNode {
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = freq;
  f.Q.value = q;
  return f;
}

/** Distortion -> sweeping low-pass -> envelope -> `out`; returns the input node. */
function roarBus(c: AudioContext, out: AudioNode, t: number): WaveShaperNode {
  const ws = c.createWaveShaper();
  ws.curve = ROAR_CURVE;
  const bp = lowpass(c, 500, 2);
  bp.frequency.setValueAtTime(500, t);
  bp.frequency.linearRampToValueAtTime(1500, t + 0.4);
  bp.frequency.linearRampToValueAtTime(700, t + ROAR_DUR);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.5, t + 0.25);
  g.gain.setValueAtTime(0.5, t + ROAR_DUR - 0.5);
  g.gain.exponentialRampToValueAtTime(0.0001, t + ROAR_DUR);
  ws.connect(bp).connect(g).connect(out);
  return ws;
}

/** Plays one roar from `t`; `noise` is a fresh looping noise source. */
export function playRoar(c: AudioContext, out: AudioNode, t: number, noise: AudioBufferSourceNode, begin: Begin): void {
  const ws = roarBus(c, out, t);
  const lfo = c.createOscillator();
  const lg = c.createGain();
  lfo.frequency.value = 7;
  lg.gain.value = 6;
  lfo.connect(lg);
  begin(lfo, t, ROAR_DUR);
  for (const [f0, ty] of ROAR_VOICES) {
    const o = c.createOscillator();
    o.type = ty;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.linearRampToValueAtTime(f0 * 1.35, t + 0.35);
    o.frequency.linearRampToValueAtTime(f0 * 0.8, t + ROAR_DUR);
    lg.connect(o.frequency);
    const og = c.createGain();
    og.gain.value = 0.25;
    o.connect(og).connect(ws);
    begin(o, t, ROAR_DUR);
  }
  const ng = c.createGain();
  ng.gain.value = 0.6;
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 900;
  bp.Q.value = 0.7;
  noise.connect(bp).connect(ng).connect(ws);
  begin(noise, t, ROAR_DUR);
}
