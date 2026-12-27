// Synthesized sound effects (Web Audio): layered baked SFX banks, music, ambience and weather / fire beds.
import { chokeVoice, type LiveVoice } from './ack.ts';
import type { AmbienceKind } from './ambience.ts';
import { type SfxAtlas, SfxBank } from './bank.ts';
import { chance } from './chance.ts';
import { FireBed } from './fire-bed.ts';
import type { Cue } from './fx-cue.ts';
import { Layers } from './layers.ts';
import type { MusicMood } from './music-score.ts';
import { Palette } from './palette.ts';
import { playThunder, WeatherBed } from './rain.ts';
import { buildMixerRig } from './rig.ts';
import { MASTER, MIN_SPOT_GAIN, NOISE_SEC, type Tier, type WeatherKind } from './sfx-data.ts';
import { Soundtrack } from './soundtrack.ts';
import { type Bucket, quantize, type Spot, SpotBuses } from './spatial.ts';
import { Sustained } from './sustain.ts';
import { Voices } from './voices.ts';
import { startWind } from './wind.ts';

/** Mixer buses: everything, the effects, the ambient wind bed (and birds / crickets), the music. */
export type SfxBus = 'master' | 'fx' | 'ambient' | 'music';

/** One per page; every effect is a no-op until toggle() turns sound on (needs a user gesture). */
export class Sfx extends Palette {
  readonly layers = new Layers();
  on = false;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private readonly bus: Partial<Record<Exclude<SfxBus, 'master'>, GainNode>> = {};
  private fxWet: GainNode | null = null;
  private musicDuck: GainNode | null = null;
  private effects: GainNode | null = null;
  private speakingUntil = 0;
  private readonly dialogue = new SpotBuses();
  /** Volume of each bus, 0–1; kept while muted and applied when the audio context starts. */
  readonly volume: Record<SfxBus, number> = { master: 1, fx: 1, ambient: 1, music: 1 };
  private track: Soundtrack | null = null;
  private mood: [MusicMood, AmbienceKind] = ['none', 'none'];
  private weather: WeatherKind = 'clear';
  private bed: WeatherBed | null = null;
  private readonly fireBed = new FireBed();
  private buf: AudioBuffer | null = null;
  private readonly last = new Map<string, number>();
  private readonly vox = new Voices();
  private readonly bank = new SfxBank();
  private readonly sustained = new Sustained(this.bank, this.vox);
  private readonly solo = new Map<string, LiveVoice>();
  private spot: Bucket | null = null;
  private pending?: { priority: number; issued: number };
  private readonly buses = new SpotBuses();

  /** Follow this effect at a world position, or fade it out when the position becomes null. */
  sustain(key: string, spot: Spot | null, age = 0): void {
    if (this.on && this.ctx && this.effects) this.sustained.follow(this.ctx, this.effects, key, spot, age);
  }
  stopSustains(): void {
    this.sustained.clear();
  }

  /** Sound effects currently alive (never above the voice cap). */
  get voices(): number {
    return this.vox.live;
  }
  /** A delayed announcement can wait for a whole sentence, including an ordinary acknowledgement. */
  get speaking(): boolean {
    const voice = this.solo.get('ack');
    return !!(voice && this.ctx && voice.end > this.ctx.currentTime);
  }
  /** True once an attached studio audio atlas has finished decoding into the sample bank. */
  get atlasReady(): boolean {
    return this.bank.ready;
  }
  /** Attaches a compressed audio atlas URL; fetched immediately and decoded when AudioContext starts. */
  setAtlas(url: string, slices: SfxAtlas): void {
    this.cancelPendingVoice();
    this.bank.setAtlasUrl(url, slices);
    if (this.ctx) void this.attachAtlas(this.ctx);
  }
  /** Appends an overlay atlas URL overriding matching keys from earlier atlases. */
  addAtlas(url: string, slices: SfxAtlas): Promise<boolean> {
    this.bank.addAtlasUrl(url, slices);
    return this.ctx ? this.attachAtlas(this.ctx) : Promise.resolve(false);
  }
  /** Attaches inline encoded audio atlas bytes (for standalone offline audition pages). */
  setAtlasData(bytes: ArrayBuffer, slices: SfxAtlas): Promise<boolean> {
    this.cancelPendingVoice();
    this.bank.setAtlasBytes(bytes, slices);
    return this.ctx ? this.attachAtlas(this.ctx) : Promise.resolve(false);
  }
  /** Appends inline encoded overlay atlas bytes overriding matching keys from earlier atlases. */
  addAtlasData(bytes: ArrayBuffer, slices: SfxAtlas): Promise<boolean> {
    this.bank.addAtlasBytes(bytes, slices);
    return this.ctx ? this.attachAtlas(this.ctx) : Promise.resolve(false);
  }
  private attachAtlas(c: AudioContext): Promise<boolean> {
    return this.bank.attach(c).then((ok) => {
      if (!ok) return false;
      if (this.fxWet) this.fxWet.gain.value = 0;
      this.track?.refresh();
      if (this.bus.ambient) this.layers.attach(c, this.bus.ambient, (key) => this.bank.pickLoaded(key));
      return true;
    });
  }
  /** Sound button: starts the audio context on first use (needs a user gesture); muted, it is suspended. */
  toggle(): void {
    const c = this.ctx ?? this.init();
    this.on = !this.on;
    if (!this.on) this.stopSustains();
    this.cancelPendingVoice();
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
  /** Weather sound (view state only): rain or snow wind on the ambient bus; kept while muted. */
  setWeather(kind: WeatherKind): void {
    if (kind === this.weather) return;
    this.weather = kind;
    this.bed?.set(kind);
  }
  /** Fire crackle level 0..1 (view state only; 0: silent) on the ambient bus; kept while muted. */
  setFire(level: number): void {
    this.fireBed.set(level);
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
    const rig = buildMixerRig(c, this.volume);
    this.master = rig.master;
    Object.assign(this.bus, rig.bus);
    this.fxWet = rig.fxWet;
    this.musicDuck = rig.musicDuck;
    this.effects = c.createGain();
    this.effects.connect(rig.bus.fx);
    this.buf = rig.noise;
    if (!this.options.sampledAmbience) startWind(c, this.buf, rig.bus.ambient);
    this.track = new Soundtrack(c, this.musicDuck, rig.bus.ambient, this.buf, (m) =>
      this.bank.pickLoaded(`music:${m}`),
    );
    this.track.set(...this.mood);
    if (!this.options.sampledAmbience) {
      this.bed = new WeatherBed(c, this.buf, rig.bus.ambient);
      this.bed.set(this.weather);
      this.fireBed.attach(c, rig.bus.ambient);
    }
    void this.attachAtlas(c);
    return c;
  }
  private ready(key: string, gap: number, cost: number, tier: Tier): AudioContext | null {
    if (!this.on || !this.ctx) return null;
    const t = performance.now();
    const prev = this.last.get(key);
    if (prev !== undefined && t - prev < gap) return null;
    if (!this.vox.fits(cost, tier)) return null;
    return this.ctx;
  }
  /** Plays the sounds `play` starts at `spot` (`spatial()`): quieter, distance-filtered and panned. */
  at(spot: Spot, play: () => void): void {
    if (!this.on || !this.ctx || spot.gain < MIN_SPOT_GAIN) return;
    this.spot = quantize(spot);
    try {
      play();
    } finally {
      this.spot = null;
    }
  }
  private out(spoken = false): AudioNode {
    const fx = (spoken ? this.bus.fx : this.effects) as GainNode;
    const buckets = spoken ? this.dialogue : this.buses;
    return this.spot && this.ctx ? buckets.input(this.ctx, fx, this.spot) : fx;
  }
  private duck(depth: number, hold: number, bus = this.musicDuck): void {
    if (!this.ctx || !bus) return;
    const t = this.ctx.currentTime;
    if (bus === this.musicDuck && t < this.speakingUntil) return;
    const g = bus.gain;
    const start = g.value;
    g.cancelScheduledValues(t);
    g.setValueAtTime(Math.max(0.05, start), t);
    g.linearRampToValueAtTime(depth, t + 0.035);
    g.setValueAtTime(depth, t + hold);
    g.linearRampToValueAtTime(1, t + hold + 0.55);
  }

  private foreground(cue: Cue, t: number, end: number): void {
    this.speakingUntil = 0;
    const hold = Math.max(0.04, end - t);
    this.duck((cue.priority ?? 0) >= 2 ? 0.42 : 0.66, hold, this.effects);
    if (cue.duck) this.duck(cue.duck[0], hold);
    this.speakingUntil = end;
  }

  /** Discard a queued first reply on mute or leaving a match. */
  cancelPendingVoice(): void {
    this.pending = undefined;
  }

  /** Keep only the latest eligible reply while its bank loads, with the original spatial placement. */
  private deferred(key: string, cue: Cue, scale: number, bankKey: string): boolean {
    const priority = cue.priority ?? 0;
    const issued = performance.now();
    const old = this.pending;
    if (old && old.priority > 0 && old.priority >= priority && issued - old.issued < 900) return true;
    const loading = this.bank.pendingFor(bankKey);
    this.pending = undefined;
    if (!loading) return false;
    const ticket = { priority, issued };
    this.pending = ticket;
    const spot = this.spot;
    void loading.then((ok) => {
      if (this.pending !== ticket) return;
      this.pending = undefined;
      if (!ok || performance.now() - issued > 900) return;
      this.spot = spot;
      try {
        this.playCue(key, cue, scale, bankKey);
      } finally {
        this.spot = null;
      }
    });
    return true;
  }

  /** Plays the clip `bankKey` as `cue` says (rate-limited by `key`). */
  playCue(key: string, cue: Cue, scale = 1, bankKey = key): void {
    const prior = cue.solo && this.solo.get(cue.solo);
    const priority = cue.priority ?? 0;
    if (prior && this.ctx && prior.end > this.ctx.currentTime && prior.priority && prior.priority >= priority) return;
    if (this.on && cue.solo === 'ack' && this.deferred(key, cue, scale, bankKey)) return;
    const c = this.ready(key, cue.gap, 1, cue.tier);
    const buf = c && (cue.spec ? this.bank.pick(c, bankKey, cue.spec) : this.bank.pickLoaded(bankKey));
    if (!buf) return;
    this.last.set(key, performance.now());
    const src = c.createBufferSource();
    src.buffer = buf;
    const rate = cue.jitter > 0 ? 1 + (chance() * 2 - 1) * cue.jitter : 1;
    src.playbackRate.value = rate;
    const g = c.createGain();
    g.gain.value = Math.max(0.001, cue.vol * scale);
    src.connect(g).connect(this.out(priority > 0));
    const t = c.currentTime;
    const end = t + buf.duration / rate + 0.02;
    this.vox.track(src);
    src.start(t);
    src.stop(end);
    if (priority > 0) this.foreground(cue, t, end);
    else if (cue.duck) this.duck(cue.duck[0], cue.duck[1]);
    if (cue.solo) this.replaceSolo(cue.solo, t, { src, gain: g, end, priority }, cue.ringOut);
  }

  private replaceSolo(group: string, t: number, voice: LiveVoice, ringOut = false): void {
    chokeVoice(this.solo.get(group), t);
    if (ringOut && !voice.priority) this.solo.delete(group);
    else this.solo.set(group, voice);
  }

  private begin(src: AudioScheduledSourceNode, t: number, dur: number, loopOffset = true): void {
    this.vox.track(src);
    if (loopOffset && 'buffer' in src) (src as AudioBufferSourceNode).start(t, chance() * NOISE_SEC);
    else src.start(t);
    src.stop(t + dur);
  }

  /** Thunder from a strike `dist` m away: starts after the sound's travel time, quieter the farther it is. */
  thunder(dist: number): void {
    const c = this.ready('thunder', 800, 2, 2);
    if (!c) return;
    this.last.set('thunder', performance.now());
    const sample = this.bank.pickLoaded('thunder');
    playThunder(c, this.out(), dist, this.buf as AudioBuffer, (s, t, d) => this.begin(s, t, d, !sample), sample);
    this.duck(0.74, 1.1);
  }
}
