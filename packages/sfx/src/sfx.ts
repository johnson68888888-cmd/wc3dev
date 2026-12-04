// Synthesized sound effects (Web Audio): thumps, bow twangs, crashes, groans, horn, boss slam and roar. Off by default.
type Wave = OscillatorType;

/** One per page; every effect is a no-op until toggle() turns sound on (needs a user gesture). */
export class Sfx {
  on = false;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private buf: AudioBuffer | null = null;
  private readonly last = new Map<string, number>();

  /** Sound button: starts the audio context on first use (needs a user gesture). */
  toggle(): void {
    const c = this.ctx ?? this.init();
    this.on = !this.on;
    if (this.on) void c.resume();
    this.out().gain.value = this.on ? 0.7 : 0;
  }

  private init(): AudioContext {
    const c = new AudioContext();
    this.ctx = c;
    this.master = c.createGain();
    this.master.gain.value = 0.7;
    this.master.connect(c.createDynamicsCompressor()).connect(c.destination);
    this.buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.wind(c);
    return c;
  }

  /** Low, slowly sweeping wind bed. */
  private wind(c: AudioContext): void {
    const w = this.noise(c);
    const f = this.filter(c, 'bandpass', 380, 0.6);
    const g = c.createGain();
    g.gain.value = 0.04;
    const lfo = c.createOscillator();
    lfo.frequency.value = 0.09;
    const lg = c.createGain();
    lg.gain.value = 160;
    lfo.connect(lg).connect(f.frequency);
    w.connect(f).connect(g).connect(this.out());
    w.start();
    lfo.start();
  }

  /** Audio context if sound is on and `key` has not played within `gap` ms. */
  private ready(key: string, gap: number): AudioContext | null {
    if (!this.on || !this.ctx) return null;
    const t = performance.now();
    const prev = this.last.get(key);
    if (prev !== undefined && t - prev < gap) return null;
    this.last.set(key, t);
    return this.ctx;
  }

  private out(): GainNode {
    return this.master as GainNode;
  }

  private noise(c: AudioContext): AudioBufferSourceNode {
    const s = c.createBufferSource();
    s.buffer = this.buf;
    s.loop = true;
    return s;
  }

  private filter(c: AudioContext, type: BiquadFilterType, freq: number, q = 1): BiquadFilterNode {
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    return f;
  }

  private env(g: GainNode, t: number, a: number, peak: number, dec: number): void {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
  }

  /** Filtered noise burst through `f` with an attack / decay envelope. */
  private burst(c: AudioContext, f: BiquadFilterNode, t: number, peak: number, dec: number, dur: number): void {
    const n = this.noise(c);
    const g = c.createGain();
    this.env(g, t, 0.01, peak, dec);
    n.connect(f).connect(g).connect(this.out());
    n.start(t);
    n.stop(t + dur);
  }

  /** Sine with an attack / decay envelope (and optional pitch drop to `f1`). */
  private tone(c: AudioContext, t: number, f0: number, f1: number, peak: number, dec: number, dur: number): void {
    const o = c.createOscillator();
    const g = c.createGain();
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + 0.35);
    this.env(g, t, 0.008, peak, dec);
    o.connect(g).connect(this.out());
    o.start(t);
    o.stop(t + dur);
  }

  thump(v = 1): void {
    const c = this.ready('thump', 60);
    if (!c) return;
    const t = c.currentTime;
    this.tone(c, t, 95, 28, 0.9 * v, 0.5, 0.7);
    const n = this.noise(c);
    const g = c.createGain();
    this.env(g, t, 0.005, 0.45 * v, 0.25);
    n.connect(this.filter(c, 'lowpass', 420))
      .connect(g)
      .connect(this.out());
    n.start(t);
    n.stop(t + 0.4);
  }

  twang(v = 0.4): void {
    const c = this.ready('twang', 45);
    if (!c) return;
    const t = c.currentTime;
    const n = this.noise(c);
    const g = c.createGain();
    this.env(g, t, 0.003, 0.25 * v, 0.12);
    n.connect(this.filter(c, 'bandpass', 1800 + Math.random() * 600, 6))
      .connect(g)
      .connect(this.out());
    n.start(t);
    n.stop(t + 0.2);
  }

  /** Low-passed noise sweeping from `f0` down to `f1` over `sweep` seconds. */
  private rumble(c: AudioContext, f0: number, f1: number, sweep: number, peak: number, dec: number): void {
    const t = c.currentTime;
    const f = this.filter(c, 'lowpass', f0);
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(f1, t + sweep);
    this.burst(c, f, t, peak, dec, dec + 0.2);
  }

  crash(): void {
    const c = this.ready('crash', 150);
    if (!c) return;
    this.thump(1.2);
    this.rumble(c, 2600, 300, 1.0, 0.7, 1.1);
  }

  slam(): void {
    const c = this.ready('slam', 200);
    if (!c) return;
    this.thump(1.8);
    this.rumble(c, 2200, 200, 1.4, 0.9, 1.6);
    const t = c.currentTime;
    const o = c.createOscillator();
    const g = c.createGain();
    o.frequency.value = 38;
    this.env(g, t, 0.02, 0.7, 1.5);
    o.connect(g).connect(this.out());
    o.start(t);
    o.stop(t + 1.7);
  }

  groan(): void {
    const c = this.ready('groan', 900);
    if (!c) return;
    const t = c.currentTime;
    const dur = 0.9 + Math.random() * 0.8;
    const f0 = 70 + Math.random() * 60;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0, t);
    o.frequency.linearRampToValueAtTime(f0 * 0.7, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.08, t + 0.2);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(this.filter(c, 'bandpass', 500 + Math.random() * 300, 3))
      .connect(g)
      .connect(this.out());
    o.start(t);
    o.stop(t + dur);
  }

  horn(): void {
    const c = this.ready('horn', 2000);
    if (!c) return;
    const t = c.currentTime;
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
      o.connect(this.filter(c, 'lowpass', 900))
        .connect(g)
        .connect(this.out());
      o.start(t);
      o.stop(t + 2.7);
    }
  }

  /** Boss roar: detuned saws and noise through a tanh distortion and a sweeping low-pass. */
  roar(): void {
    const c = this.ready('roar', 1500);
    if (!c) return;
    const t = c.currentTime;
    const ws = this.roarBus(c, t);
    const lfo = c.createOscillator();
    const lg = c.createGain();
    lfo.frequency.value = 7;
    lg.gain.value = 6;
    lfo.connect(lg);
    lfo.start(t);
    lfo.stop(t + ROAR_DUR);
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
      o.start(t);
      o.stop(t + ROAR_DUR);
    }
    const n = this.noise(c);
    const ng = c.createGain();
    ng.gain.value = 0.6;
    n.connect(this.filter(c, 'bandpass', 900, 0.7))
      .connect(ng)
      .connect(ws);
    n.start(t);
    n.stop(t + ROAR_DUR);
  }

  /** Distortion -> sweeping low-pass -> envelope -> master; returns the input node. */
  private roarBus(c: AudioContext, t: number): WaveShaperNode {
    const ws = c.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) curve[i] = Math.tanh((i / 512 - 1) * 3.5);
    ws.curve = curve;
    const bp = this.filter(c, 'lowpass', 500, 2);
    bp.frequency.setValueAtTime(500, t);
    bp.frequency.linearRampToValueAtTime(1500, t + 0.4);
    bp.frequency.linearRampToValueAtTime(700, t + ROAR_DUR);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.25);
    g.gain.setValueAtTime(0.5, t + ROAR_DUR - 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ROAR_DUR);
    ws.connect(bp).connect(g).connect(this.out());
    return ws;
  }
}

const HORN: readonly (readonly [number, number])[] = [
  [110, 0.25],
  [165, 0.12],
  [220, 0.06],
];
const ROAR_DUR = 1.9;
const ROAR_VOICES: readonly (readonly [number, Wave])[] = [
  [58, 'sawtooth'],
  [87, 'sawtooth'],
  [43, 'square'],
];
