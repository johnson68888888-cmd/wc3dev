// Synthesized sound effects (Web Audio): thump, twang, crash, groan, horn, alert, deny, slam, roar, ack. Off at start.
import { ACK_GAP, type AckKind, type AckVoice, playAck } from './ack.ts';
import type { AmbienceKind } from './ambience.ts';
import { playGroan } from './groan.ts';
import { playHorn } from './horn.ts';
import type { MusicMood } from './music-score.ts';
import { playThunder, WeatherBed } from './rain.ts';
import { playRoar } from './roar.ts';
import { NOISE_SEC, type Tier, type WeatherKind } from './sfx-data.ts';
import { Soundtrack } from './soundtrack.ts';
import { Placed, type Spot } from './spatial.ts';
import { Voices } from './voices.ts';
import { startWind } from './wind.ts';

/** Envelope: attack seconds, peak gain, decay seconds. */
type Env = readonly [a: number, peak: number, dec: number];

/** Mixer buses: everything, the effects, the ambient wind bed (and birds / crickets), the music. */
export type SfxBus = 'master' | 'fx' | 'ambient' | 'music';
/** Master gain at full volume (headroom for the compressor). */
const MASTER = 0.7;
/** Placed sounds quieter than this are not played at all (they would only use up voices). */
const MIN_SPOT_GAIN = 0.01;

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
  private weather: WeatherKind = 'clear';
  private bed: WeatherBed | null = null;
  private buf: AudioBuffer | null = null;
  private readonly last = new Map<string, number>();
  private readonly vox = new Voices();
  /** Placement of the sound `at()` is playing. */
  private spot: Placed | null = null;

  /** One-shot sources currently alive (never above the voice cap). */
  get voices(): number {
    return this.vox.live;
  }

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

  /** Weather sound (view state only): rain hiss or snow wind on the ambient bus; kept while muted. */
  setWeather(kind: WeatherKind): void {
    if (kind === this.weather) return;
    this.weather = kind;
    this.bed?.set(kind);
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
    this.buf = c.createBuffer(1, c.sampleRate * NOISE_SEC, c.sampleRate);
    const d = this.buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    startWind(c, this.buf, this.bus.ambient as GainNode);
    this.track = new Soundtrack(c, this.bus.music as GainNode, this.bus.ambient as GainNode, this.buf);
    this.track.set(...this.mood);
    this.bed = new WeatherBed(c, this.buf, this.bus.ambient as GainNode);
    this.bed.set(this.weather);
    return c;
  }

  /** Audio context if sound is on, `key` has not played within `gap` ms and `cost` more sources fit its `tier`. */
  private ready(key: string, gap: number, cost: number, tier: Tier): AudioContext | null {
    if (!this.on || !this.ctx) return null;
    const t = performance.now();
    const prev = this.last.get(key);
    if (prev !== undefined && t - prev < gap) return null;
    if (!this.vox.fits(cost, tier)) return null;
    this.last.set(key, t);
    return this.ctx;
  }

  /** Plays the sounds `play` starts at `spot` (`spatial()`): quieter and panned. Voice cap and rate limits apply as
   *  usual; sounds too far away to hear are skipped before they count. */
  at(spot: Spot, play: () => void): void {
    if (!this.on || !this.ctx || spot.gain < MIN_SPOT_GAIN) return;
    this.spot = new Placed(spot);
    try {
      play();
    } finally {
      this.spot = null;
    }
  }

  /** The bus every one-shot sound plays into: the effects bus, or the placed sound's own gain + panner. */
  private out(): AudioNode {
    const fx = this.bus.fx as GainNode;
    return this.spot && this.ctx ? this.spot.input(this.ctx, fx) : fx;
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

  /** Counts `src` and starts it at `t` for `dur` seconds; noise starts at a random point of its buffer. */
  private begin(src: AudioScheduledSourceNode, t: number, dur: number): void {
    this.vox.track(src);
    if ('buffer' in src) (src as AudioBufferSourceNode).start(t, Math.random() * NOISE_SEC);
    else src.start(t);
    src.stop(t + dur);
  }

  /** Plays `src` from t to t + dur through `via` (if any) and gain `g` into `dest` (default: the fx bus). */
  private route(
    src: AudioScheduledSourceNode,
    g: GainNode,
    t: number,
    dur: number,
    via?: AudioNode,
    dest: AudioNode = this.out(),
  ): void {
    (via ? src.connect(via) : src).connect(g).connect(dest);
    this.begin(src, t, dur);
  }

  /** Low-pass / band-pass at fixed parameters, shared by every sound that asks for it. */
  private shared(c: AudioContext, type: BiquadFilterType, freq: number, q = 1): BiquadFilterNode {
    if (this.spot) {
      const f = this.filter(c, type, freq, q);
      f.connect(this.out());
      return f;
    }
    return this.vox.shared(c, this.out(), type, freq, q);
  }

  /** `route` with an attack `a` / decay `dec` envelope peaking at `peak`. */
  private voice(
    c: AudioContext,
    src: AudioScheduledSourceNode,
    t: number,
    dur: number,
    env: Env,
    via?: AudioNode,
    dest?: AudioNode,
  ): void {
    const g = c.createGain();
    this.env(g, t, ...env);
    this.route(src, g, t, dur, via, dest);
  }

  /** Sine with an attack / decay envelope (and optional pitch drop to `f1`). */
  private tone(c: AudioContext, t: number, f0: number, f1: number, peak: number, dec: number, dur: number): void {
    const o = c.createOscillator();
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + 0.35);
    this.voice(c, o, t, dur, [0.008, peak, dec]);
  }

  thump(v = 1): void {
    const c = this.ready('thump', 60, 2, 0);
    if (c) this.thumpAt(c, v);
  }

  private thumpAt(c: AudioContext, v: number): void {
    const t = c.currentTime;
    this.tone(c, t, 95, 28, 0.9 * v, 0.5, 0.7);
    this.voice(c, this.noise(c), t, 0.4, [0.005, 0.45 * v, 0.25], undefined, this.shared(c, 'lowpass', 420));
  }

  twang(v = 0.4): void {
    const c = this.ready('twang', 45, 1, 0);
    if (!c) return;
    const f = this.shared(c, 'bandpass', 1800 + Math.floor(Math.random() * 4) * 200, 6);
    this.voice(c, this.noise(c), c.currentTime, 0.2, [0.003, 0.25 * v, 0.12], undefined, f);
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
    const c = this.ready('crash', 150, 3, 2);
    if (!c) return;
    this.thumpAt(c, 1.2);
    this.rumble(c, 2600, 300, 1.0, 0.7, 1.1);
  }

  slam(): void {
    const c = this.ready('slam', 200, 4, 2);
    if (!c) return;
    this.thumpAt(c, 1.8);
    this.rumble(c, 2200, 200, 1.4, 0.9, 1.6);
    const o = c.createOscillator();
    o.frequency.value = 38;
    this.voice(c, o, c.currentTime, 1.7, [0.02, 0.7, 1.5]);
  }

  groan(): void {
    const c = this.ready('groan', 900, 1, 0);
    if (c)
      playGroan(c, this.shared(c, 'bandpass', 500 + Math.floor(Math.random() * 4) * 100, 3), (...a) =>
        this.voice(c, ...a),
      );
  }

  /** Unit acknowledgement on select / order; one per `ACK_GAP` ms per unit kind `key`, on the fx bus. */
  ack(key: string, voice: AckVoice, kind: AckKind): void {
    const c = this.ready(`ack:${key}`, ACK_GAP, voice.blips, 0);
    if (c) playAck(c, this.shared(c, 'lowpass', voice.cut), c.currentTime, voice, kind, this.vox.track);
  }

  horn(): void {
    const c = this.ready('horn', 2000, 3, 2);
    if (c) playHorn(c, this.shared(c, 'lowpass', 900), c.currentTime, this.vox.track);
  }

  /** Under-attack alert: two short rising pings. */
  alert(): void {
    const c = this.ready('alert', 400, 2, 1);
    if (!c) return;
    const t = c.currentTime;
    this.tone(c, t, 660, 660, 0.3, 0.12, 0.2);
    this.tone(c, t + 0.14, 880, 880, 0.3, 0.18, 0.3);
  }

  /** Refused command: one falling tone. */
  deny(): void {
    const c = this.ready('deny', 150, 1, 0);
    if (c) this.tone(c, c.currentTime, 240, 120, 0.3, 0.12, 0.3);
  }

  /** Thunder from a strike `dist` m away: starts after the sound's travel time, quieter the farther it is. */
  thunder(dist: number): void {
    const c = this.ready('thunder', 800, 2, 2);
    if (!c) return;
    playThunder(c, this.out(), dist, this.buf as AudioBuffer, (s, t, d) => this.begin(s, t, d));
  }

  /** Boss roar: detuned saws and noise through a tanh distortion and a sweeping low-pass. */
  roar(): void {
    const c = this.ready('roar', 1500, 5, 2);
    if (c) playRoar(c, this.out(), c.currentTime, this.noise(c), (s, t, d) => this.begin(s, t, d));
  }
}
