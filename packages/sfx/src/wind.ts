// Low, slowly sweeping wind bed: looping noise through a band-pass whose centre drifts.

/** Starts the wind from `noise` into `dest`; runs until the context closes. */
export function startWind(c: AudioContext, noise: AudioBuffer, dest: AudioNode): void {
  const w = c.createBufferSource();
  w.buffer = noise;
  w.loop = true;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 380;
  f.Q.value = 0.6;
  const g = c.createGain();
  g.gain.value = 0.04;
  const lfo = c.createOscillator();
  lfo.frequency.value = 0.09;
  const lg = c.createGain();
  lg.gain.value = 160;
  lfo.connect(lg).connect(f.frequency);
  w.connect(f).connect(g).connect(dest);
  w.start();
  lfo.start();
}
