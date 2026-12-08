// Synthesized sound effects (Web Audio): thump, twang, crash, groan, horn, alert, ping, deny, slam, roar. Off by default.
import type { AmbienceKind } from './ambience.ts';
import type { MusicMood } from './music-score.ts';
import { HORN, ROAR_CURVE, ROAR_DUR, ROAR_VOICES } from './sfx-data.ts';
import { Soundtrack } from './soundtrack.ts';

/** Envelope: attack seconds, peak gain, decay seconds. */
type Env = readonly [a: number, peak: number, dec: number];

/** Mixer buses: everything, the effects, the ambient wind bed (and birds / crickets), the music. */
export type SfxBus = 'master' | 'fx' | 'ambient' | 'music';
/** Master gain at full volume (headroom for the compressor). */
const MASTER = 0.7;

/** One per page; every effect is a no-op until toggle() turns sound on (needs a user gesture). */
export class Sfx {
  on = false;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private readonly bus: Partial<Record<Exclude<SfxBus, 'master'>, GainNode>> = {};
  /** Volume of each bus, 0–1; kept while muted and applied when the audio context starts. */
  readonly volume: Record<SfxBus, number> = { master: 1, fx: 1, ambient: 1, music: 1 };
  private track: Soundtrack | null = null;
  private mood: [MusicMood, AmbienceKind] = ['none', 'none'];
  private buf: AudioBuffer | null = null;
  private readonly last = new Map<string, number>();

  /** Sound button: starts the audio context on first use (needs a user gesture); muted, it is suspended, so the
   *  wind bed does not keep the audio thread busy. */
  toggle(): void {
    const c = this.ctx ?? this.init();
    this.on = !this.on;
    this.applyMaster();
    this.track?.run(this.on);
    void (this.on ? c.resume() : c.suspend());
  }

  /** Music mood and ambience (view state only); kept while muted and applied when sound starts. */
  setMood(music: MusicMood, ambience: AmbienceKind): void {
    if (music === this.mood[0] && ambience === this.mood[1]) return;
    this.mood = [music, ambience];
    this.track?.set(music, ambience);
  }

  /** Sets one bus's volume (clamped to 0–1); works before sound is on. */
  setVolume(bus: SfxBus, v: number): void {
    this.volume[bus] = Math.min(1, Math.max(0, v));
    if (bus === 'master') this.applyMaster();
    else if (this.bus[bus]) this.bus[bus].gain.value = this.volume[bus];
  }

  private applyMaster(): void {
    if (this.master) this.master.gain.value = this.on ? MASTER * this.volume.master : 0;
  }

  private init(): AudioContext {
    const c = new AudioContext();
    this.ctx = c;
    this.master = c.createGain();
    this.master.gain.value = MASTER * this.volume.master;
    this.master.connect(c.createDynamicsCompressor()).connect(c.destination);
    for (const k of ['fx', 'ambient', 'music'] as const) {
      const g = c.createGain();
      g.gain.value = this.volume[k];
      g.connect(this.master);
      this.bus[k] = g;
    }
    this.buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.wind(c);
    this.track = new Soundtrack(c, this.bus.music as GainNode, this.bus.ambient as GainNode, this.buf);
    this.track.set(...this.mood);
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
    w.connect(f)
      .connect(g)
      .connect(this.bus.ambient as GainNode);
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

  /** The effects bus every one-shot sound plays into. */
  private out(): GainNode {
    return this.bus.fx as GainNode;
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

  /** Attack `a` seconds up to `peak`, then exponential decay over `dec` seconds. */
  private env(g: GainNode, t: number, a: number, peak: number, dec: number): void {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
  }

  /** Plays `src` from t to t + dur through `via` (if any) and gain `g` into the master. */
  private route(src: AudioScheduledSourceNode, g: GainNode, t: number, dur: number, via?: AudioNode): void {
    (via ? src.connect(via) : src).connect(g).connect(this.out());
    src.start(t);
    src.stop(t + dur);
  }

  /** `route` with an attack `a` / decay `dec` envelope peaking at `peak`. */
  private voice(
    c: AudioContext,
    src: AudioScheduledSourceNode,
    t: number,
    dur: number,
    env: Env,
    via?: AudioNode,
  ): void {
    const g = c.createGain();
    this.env(g, t, ...env);
    this.route(src, g, t, dur, via);
  }

  /** Sine with an attack / decay envelope (and optional pitch drop to `f1`). */
  private tone(c: AudioContext, t: number, f0: number, f1: number, peak: number, dec: number, dur: number): void {
    const o = c.createOscillator();
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + 0.35);
    this.voice(c, o, t, dur, [0.008, peak, dec]);
  }

  thump(v = 1): void {
    const c = this.ready('thump', 60);
    if (!c) return;
    const t = c.currentTime;
    this.tone(c, t, 95, 28, 0.9 * v, 0.5, 0.7);
    this.voice(c, this.noise(c), t, 0.4, [0.005, 0.45 * v, 0.25], this.filter(c, 'lowpass', 420));
  }

  twang(v = 0.4): void {
    const c = this.ready('twang', 45);
    if (!c) return;
    const f = this.filter(c, 'bandpass', 1800 + Math.random() * 600, 6);
    this.voice(c, this.noise(c), c.currentTime, 0.2, [0.003, 0.25 * v, 0.12], f);
  }

  /** Low-passed noise sweeping from `f0` down to `f1` over `sweep` seconds. */
  private rumble(c: AudioContext, f0: number, f1: number, sweep: number, peak: number, dec: number): void {
    const t = c.currentTime;
    const f = this.filter(c, 'lowpass', f0);
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(f1, t + sweep);
    this.voice(c, this.noise(c), t, dec + 0.2, [0.01, peak, dec], f);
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
    const o = c.createOscillator();
    o.frequency.value = 38;
    this.voice(c, o, c.currentTime, 1.7, [0.02, 0.7, 1.5]);
  }

  groan(): void {
    const c = this.ready('groan', 900);
    if (!c) return;
    const t = c.currentTime;
    const dur = 0.9 + Math.random() * 0.8;
    const f0 = 70 + Math.random() * 60;
    const o = c.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0, t);
    o.frequency.linearRampToValueAtTime(f0 * 0.7, t + dur);
    this.voice(c, o, t, dur, [0.2, 0.08, dur - 0.2], this.filter(c, 'bandpass', 500 + Math.random() * 300, 3));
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
      this.route(o, g, t, 2.7, this.filter(c, 'lowpass', 900));
    }
  }

  /** Under-attack alert: two short rising pings. */
  alert(): void {
    const c = this.ready('alert', 400);
    if (!c) return;
    const t = c.currentTime;
    this.tone(c, t, 660, 660, 0.3, 0.12, 0.2);
    this.tone(c, t + 0.14, 880, 880, 0.3, 0.18, 0.3);
  }

  /** Player-placed map signal: one soft rising ping. */
  ping(): void {
    const c = this.ready('ping', 400);
    if (c) this.tone(c, c.currentTime, 520, 1040, 0.25, 0.25, 0.3);
  }

  /** Refused command: one falling tone. */
  deny(): void {
    const c = this.ready('deny', 150);
    if (c) this.tone(c, c.currentTime, 240, 120, 0.3, 0.12, 0.3);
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
    ws.curve = ROAR_CURVE;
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
