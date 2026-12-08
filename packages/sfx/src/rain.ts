// Weather sound: the rain / snow noise bed (started and faded out on demand) and synth thunder.
import type { Begin } from './roar.ts';
import { THUNDER, WEATHER_BED, type WeatherKind } from './sfx-data.ts';

interface Bed {
  src: AudioBufferSourceNode;
  lfo: OscillatorNode;
  depth: GainNode;
  filter: BiquadFilterNode;
  gain: GainNode;
}

/** One looping noise bed for the current weather: rain hiss, or a slow wind swell for snow. */
export class WeatherBed {
  private bed: Bed | null = null;

  private readonly c: AudioContext;
  private readonly noise: AudioBuffer;
  private readonly dest: AudioNode;

  constructor(c: AudioContext, noise: AudioBuffer, dest: AudioNode) {
    this.c = c;
    this.noise = noise;
    this.dest = dest;
  }

  /** Fades the bed in for rain / snow (starting it if needed) and out, then stops it, for clear / fog. */
  set(kind: WeatherKind): void {
    const t = this.c.currentTime;
    if (kind !== 'rain' && kind !== 'snow') {
      if (!this.bed) return;
      const { src, lfo, gain } = this.bed;
      this.bed = null;
      this.ramp(gain, 0, t, WEATHER_BED.rain.fade);
      src.stop(t + WEATHER_BED.rain.fade + 0.1);
      lfo.stop(t + WEATHER_BED.rain.fade + 0.1);
      return;
    }
    const w = WEATHER_BED[kind];
    this.bed ??= this.start();
    const b = this.bed;
    b.filter.frequency.value = w.freq;
    b.filter.Q.value = w.q;
    b.lfo.frequency.value = w.rate;
    b.depth.gain.value = w.drift;
    this.ramp(b.gain, w.gain, t, w.fade);
  }

  private ramp(g: GainNode, to: number, t: number, fade: number): void {
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(g.gain.value, t);
    g.gain.linearRampToValueAtTime(to, t + fade);
  }

  private start(): Bed {
    const c = this.c;
    const src = c.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    const gain = c.createGain();
    gain.gain.value = 0;
    const lfo = c.createOscillator();
    const depth = c.createGain();
    depth.gain.value = 0;
    lfo.connect(depth).connect(filter.frequency);
    src.connect(filter).connect(gain).connect(this.dest);
    src.start();
    lfo.start();
    return { src, lfo, depth, filter, gain };
  }
}

/** Thunder from a strike `dist` m away, starting after the sound's travel time: a noise rumble through a falling
 *  low-pass plus a sub tone; farther is quieter and shorter. */
export function playThunder(c: AudioContext, out: AudioNode, dist: number, noise: AudioBuffer, begin: Begin): void {
  const t = c.currentTime + dist / THUNDER.speed;
  const power = 1 - (1 - THUNDER.far) * Math.min(1, dist / THUNDER.farDist);
  const dur = THUNDER.dur[0] + (THUNDER.dur[1] - THUNDER.dur[0]) * power;
  const peak = THUNDER.peak * power;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + 0.08);
  g.gain.exponentialRampToValueAtTime(peak * 0.45, t + dur * 0.3);
  g.gain.exponentialRampToValueAtTime(peak * 0.7, t + dur * 0.4);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 1.2;
  lp.frequency.setValueAtTime(THUNDER.cut0, t);
  lp.frequency.exponentialRampToValueAtTime(THUNDER.cut1, t + dur);
  lp.connect(g).connect(out);
  const n = c.createBufferSource();
  n.buffer = noise;
  n.loop = true;
  n.connect(lp);
  begin(n, t, dur);
  const o = c.createOscillator();
  o.frequency.value = THUNDER.sub;
  const og = c.createGain();
  og.gain.setValueAtTime(0.0001, t);
  og.gain.exponentialRampToValueAtTime(0.5 * power, t + 0.15);
  og.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.8);
  o.connect(og).connect(out);
  begin(o, t, dur * 0.8);
}
