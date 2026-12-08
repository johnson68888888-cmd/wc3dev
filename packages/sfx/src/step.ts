// Footfall: a short filtered noise burst (plus a low thud, or a splash on wet ground) shaped per surface.
import { STEP_VOICE, type Surface } from './sfx-data.ts';

/** Plays one source from t for dur seconds through [attack, peak, decay], optionally via a filter. */
export type StepVoice = (
  src: AudioScheduledSourceNode,
  t: number,
  dur: number,
  env: readonly [number, number, number],
  via?: AudioNode,
) => void;

/** Sources one footfall starts (the cost booked against the voice cap). */
export function stepSources(surface: Surface): number {
  const p = STEP_VOICE[surface];
  return 1 + (p.tone > 0 ? 1 : 0) + (p.splash ? 1 : 0);
}

/** `v` scales loudness; pitch and level vary a little per step. */
export function playStep(
  c: AudioContext,
  surface: Surface,
  v: number,
  noise: () => AudioBufferSourceNode,
  shared: (type: BiquadFilterType, freq: number, q: number) => BiquadFilterNode,
  voice: StepVoice,
): void {
  const p = STEP_VOICE[surface];
  const t = c.currentTime;
  const j = 0.8 + Math.random() * 0.4;
  voice(noise(), t, p.dec + 0.1, [p.a, p.gain * v * j, p.dec], shared(p.type, p.freq, p.q));
  if (p.tone > 0) {
    const o = c.createOscillator();
    o.frequency.value = p.tone * (0.9 + Math.random() * 0.2);
    voice(o, t, p.td + 0.1, [0.004, p.tg * v * j, p.td]);
  }
  if (p.splash)
    voice(noise(), t + 0.03, p.dec + 0.1, [0.01, p.gain * 0.5 * v * j, p.dec], shared('highpass', 4000, 0.7));
}
