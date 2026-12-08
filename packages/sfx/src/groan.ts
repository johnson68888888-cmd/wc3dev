// Zombie groan: a falling sawtooth through a band-pass.

/** Plays the sound's one source through `voice` (source, start, length, [attack, peak, decay], filter). */
export type Voice = (
  src: AudioScheduledSourceNode,
  t: number,
  dur: number,
  env: readonly [number, number, number],
  via: AudioNode,
) => void;

export function playGroan(c: AudioContext, band: BiquadFilterNode, voice: Voice): void {
  const t = c.currentTime;
  const dur = 0.9 + Math.random() * 0.8;
  const f0 = 70 + Math.random() * 60;
  const o = c.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(f0, t);
  o.frequency.linearRampToValueAtTime(f0 * 0.7, t + dur);
  voice(o, t, dur, [0.2, 0.08, dur - 0.2], band);
}
