// Weather sound: stereo rain (mist + droplet patter) and snow gale beds, plus distance-shaped rolling thunder.
import { rng } from '@wc3dev/core';
import { addNoise, fillBrown, fillPink, polish, scatter } from './dsp.ts';
import { THUNDER, WEATHER_BED, type WeatherKind } from './sfx-data.ts';

/** Starts a scheduled source at `t` for `dur` seconds and tracks it against the voice cap. */
export type Begin = (src: AudioScheduledSourceNode, t: number, dur: number) => void;

const BED_SEC = 4;

/** Seamless stereo rain loop: misty pink rain sheet plus soft stochastic water droplet patter. */
function rainBuffer(c: AudioContext): AudioBuffer {
  const rate = c.sampleRate;
  const len = Math.max(64, Math.round(rate * BED_SEC));
  const buf = c.createBuffer(2, len, rate);
  const fade = Math.min(Math.floor(len / 4), Math.round(rate * 0.2));
  for (let ch = 0; ch < 2; ch++) {
    const rnd = rng(ch ? 0x2b8f : 0x91e3);
    const sheet = new Float32Array(len + fade);
    fillPink(sheet, rnd);
    const out = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      let s = sheet[i] * 0.72;
      if (i < fade) s = s * (i / fade) + sheet[len + i] * 0.72 * (1 - i / fade);
      out[i] = s;
    }
    scatter(90, 0.04, BED_SEC - 0.12, 1, rnd, (at) => {
      const f = 1900 + rnd() * 3400;
      addNoise(out, rate, at, 0.025, f, f * 0.6, 2.6, 'bp', 0.16 + rnd() * 0.18, 0.001, 0.007, rnd, 'white');
    });
    polish(out, rate, 1.0, 0.85);
  }
  return buf;
}

/** Seamless stereo winter snow gale: deep rolling brown/pink howling wind. */
function snowBuffer(c: AudioContext): AudioBuffer {
  const rate = c.sampleRate;
  const len = Math.max(64, Math.round(rate * BED_SEC));
  const buf = c.createBuffer(2, len, rate);
  const fade = Math.min(Math.floor(len / 4), Math.round(rate * 0.25));
  for (let ch = 0; ch < 2; ch++) {
    const rnd = rng(ch ? 0x61d7 : 0x38a5);
    const pink = new Float32Array(len + fade);
    const brown = new Float32Array(len + fade);
    fillPink(pink, rnd);
    fillBrown(brown, rnd, 0.993);
    const out = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      let s = pink[i] * 0.45 + brown[i] * 0.72;
      if (i < fade) {
        const u = i / fade;
        s = s * u + (pink[len + i] * 0.45 + brown[len + i] * 0.72) * (1 - u);
      }
      out[i] = s;
    }
    polish(out, rate, 1.0, 0.85);
  }
  return buf;
}

interface Bed {
  src: AudioBufferSourceNode;
  lfo: OscillatorNode;
  depth: GainNode;
  filter: BiquadFilterNode;
  gain: GainNode;
}

/** One looping stereo bed for the current weather: misty rain patter, or a slow winter snow gale. */
export class WeatherBed {
  private bed: Bed | null = null;
  private rainBuf: AudioBuffer | null = null;
  private snowBuf: AudioBuffer | null = null;
  private readonly c: AudioContext;
  private readonly dest: AudioNode;

  constructor(c: AudioContext, _noise: AudioBuffer, dest: AudioNode) {
    this.c = c;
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
    const buf = this.buffer(kind);
    this.bed ??= this.start(buf);
    const b = this.bed;
    if (b.src.buffer !== buf) b.src.buffer = buf;
    b.filter.frequency.value = w.freq;
    b.filter.Q.value = w.q;
    b.lfo.frequency.value = w.rate;
    b.depth.gain.value = w.drift;
    this.ramp(b.gain, w.gain, t, w.fade);
  }

  private buffer(kind: 'rain' | 'snow'): AudioBuffer {
    if (kind === 'rain') {
      this.rainBuf ??= rainBuffer(this.c);
      return this.rainBuf;
    }
    this.snowBuf ??= snowBuffer(this.c);
    return this.snowBuf;
  }

  private ramp(g: GainNode, to: number, t: number, fade: number): void {
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(g.gain.value, t);
    g.gain.linearRampToValueAtTime(to, t + fade);
  }

  private start(buf: AudioBuffer): Bed {
    const c = this.c;
    const src = c.createBufferSource();
    src.buffer = buf;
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

/** Thunder from a strike `dist` m away: uses a studio thunder sample if loaded, else distance-shaped noise rumble. */
export function playThunder(
  c: AudioContext,
  out: AudioNode,
  dist: number,
  noise: AudioBuffer,
  begin: Begin,
  sample?: AudioBuffer | null,
): void {
  const t = c.currentTime + dist / THUNDER.speed;
  const near = 1 - Math.min(1, dist / THUNDER.farDist);
  const power = THUNDER.far + (1 - THUNDER.far) * near;
  if (sample) {
    const src = c.createBufferSource();
    src.buffer = sample;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 600 + near * 14000;
    const g = c.createGain();
    g.gain.value = 0.88 * power;
    src.connect(lp).connect(g).connect(out);
    begin(src, t, sample.duration + 0.05);
    return;
  }
  const dur = THUNDER.dur[0] + (THUNDER.dur[1] - THUNDER.dur[0]) * power;
  const peak = THUNDER.peak * power;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + 0.035 + (1 - near) * 0.08);
  g.gain.exponentialRampToValueAtTime(peak * 0.36, t + dur * 0.24);
  g.gain.exponentialRampToValueAtTime(peak * 0.72, t + dur * 0.38);
  g.gain.exponentialRampToValueAtTime(peak * 0.28, t + dur * 0.64);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 1.1;
  lp.frequency.setValueAtTime(THUNDER.cut0 * (0.45 + 0.75 * near), t);
  lp.frequency.exponentialRampToValueAtTime(THUNDER.cut1, t + dur);
  lp.connect(g).connect(out);
  const n = c.createBufferSource();
  n.buffer = noise;
  n.loop = true;
  n.connect(lp);
  begin(n, t, dur);
  const o = c.createOscillator();
  o.frequency.setValueAtTime(THUNDER.sub * 1.25, t);
  o.frequency.exponentialRampToValueAtTime(THUNDER.sub * 0.68, t + dur * 0.8);
  const og = c.createGain();
  og.gain.setValueAtTime(0.0001, t);
  og.gain.exponentialRampToValueAtTime(0.55 * power, t + 0.12);
  og.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.82);
  o.connect(og).connect(out);
  begin(o, t, dur * 0.82);
}
