// Synth building blocks for the music voices: note routing, envelopes, oscillators, filters, noise.

/** Where a note goes: the style's bus (dry + reverb send), the echo send, the shared noise buffer. */
export interface Rig {
  c: AudioContext;
  /** tonal voices: ducked by the big drums (side-chain pumping) */
  out: AudioNode;
  /** drums and impacts: straight to the style's bus */
  hit: AudioNode;
  echo: AudioNode;
  noise: AudioBuffer;
}

export const hz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

/** Gain envelope: ramps up over `a` s to `peak`, holds until `a + hold`, then dies over `rel` s. */
export function env(r: Rig, t: number, a: number, peak: number, hold: number, rel: number): GainNode {
  const g = r.c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.setValueAtTime(peak, t + a + hold);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + rel);
  return g;
}

export function osc(r: Rig, type: OscillatorType, f: number, cents = 0): OscillatorNode {
  const o = r.c.createOscillator();
  o.type = type;
  o.frequency.value = f;
  o.detune.value = cents;
  return o;
}

export function lowpass(r: Rig, f: number, q = 0.7): BiquadFilterNode {
  const b = r.c.createBiquadFilter();
  b.type = 'lowpass';
  b.frequency.value = f;
  b.Q.value = q;
  return b;
}

/** Starts the sources at t, stops them at `end`, and sends them through `chain` into the gain `g`. */
export function play(
  srcs: readonly AudioScheduledSourceNode[],
  chain: AudioNode,
  g: AudioNode,
  t: number,
  end: number,
): void {
  for (const s of srcs) {
    s.connect(chain);
    s.start(t);
    s.stop(end);
  }
  if (chain !== g) chain.connect(g);
}

/** The shared noise buffer as a source (looped for sustained noises). */
export function noiseSrc(r: Rig, loop = false): AudioBufferSourceNode {
  const n = r.c.createBufferSource();
  n.buffer = r.noise;
  n.loop = loop;
  return n;
}

export function filter(r: Rig, type: BiquadFilterType, f: number, q = 0.7): BiquadFilterNode {
  const b = r.c.createBiquadFilter();
  b.type = type;
  b.frequency.value = f;
  b.Q.value = q;
  return b;
}
