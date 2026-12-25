// Synthesized sound effects (Web Audio): layered baked SFX banks, music, ambience and weather / fire beds.
import { ACK_GAP, type AckKind, type AckVoice, cachedAckSpec, chokeVoice, type LiveVoice } from './ack.ts';
import type { AmbienceKind } from './ambience.ts';
import { type BakeSpec, type SfxAtlas, SfxBank } from './bank.ts';
import { chance } from './chance.ts';
import { FireBed } from './fire-bed.ts';
import { CUES, type Cue, type CueKey, castCue, fanfareCue, lootCue, stepCue } from './fx-cue.ts';
import type { CastKind } from './fx-magic.ts';
import type { FanfareKind } from './fx-ui.ts';
import type { MusicMood } from './music-score.ts';
import { playThunder, WeatherBed } from './rain.ts';
import { buildMixerRig } from './rig.ts';
import { MASTER, MIN_SPOT_GAIN, NOISE_SEC, type Surface, type Tier, type WeatherKind } from './sfx-data.ts';
import { Soundtrack } from './soundtrack.ts';
import { type Bucket, quantize, type Spot, SpotBuses } from './spatial.ts';
import { Voices } from './voices.ts';
import { startWind } from './wind.ts';

/** Mixer buses: everything, the effects, the ambient wind bed (and birds / crickets), the music. */
export type SfxBus = 'master' | 'fx' | 'ambient' | 'music';

/** One per page; every effect is a no-op until toggle() turns sound on (needs a user gesture). */
export class Sfx {
  on = false;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private readonly bus: Partial<Record<Exclude<SfxBus, 'master'>, GainNode>> = {};
  private fxWet: GainNode | null = null;
  private musicDuck: GainNode | null = null;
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
  private readonly ackSpecs = new Map<string, BakeSpec>();
  private readonly solo = new Map<string, LiveVoice>();
  private spot: Bucket | null = null;
  private readonly buses = new SpotBuses();

  /** One-shot sources currently alive (never above the voice cap). */
  get voices(): number {
    return this.vox.live;
  }
  /** True once an attached studio audio atlas has finished decoding into the sample bank. */
  get atlasReady(): boolean {
    return this.bank.ready;
  }
  /** Attaches a compressed audio atlas URL; fetched immediately and decoded when AudioContext starts. */
  setAtlas(url: string, slices: SfxAtlas): void {
    this.bank.setAtlasUrl(url, slices);
    if (this.ctx) void this.attachAtlas(this.ctx);
  }
  /** Appends an overlay atlas URL (e.g. localized voices) overriding matching keys from earlier atlases. */
  addAtlas(url: string, slices: SfxAtlas): Promise<boolean> {
    this.bank.addAtlasUrl(url, slices);
    return this.ctx ? this.attachAtlas(this.ctx) : Promise.resolve(false);
  }
  /** Removes all overlay atlases so overridden keys revert immediately to the base atlas. */
  clearOverlays(): void {
    this.bank.clearOverlays();
  }
  /** Attaches inline encoded audio atlas bytes (for standalone offline audition pages). */
  setAtlasData(bytes: ArrayBuffer, slices: SfxAtlas): Promise<boolean> {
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
      return true;
    });
  }
  /** Sound button: starts the audio context on first use (needs a user gesture); muted, it is suspended. */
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
    this.buf = rig.noise;
    startWind(c, this.buf, rig.bus.ambient);
    this.track = new Soundtrack(c, this.musicDuck, rig.bus.ambient, this.buf, (m) =>
      this.bank.pickLoaded(`music:${m}`),
    );
    this.track.set(...this.mood);
    this.bed = new WeatherBed(c, this.buf, rig.bus.ambient);
    this.bed.set(this.weather);
    this.fireBed.attach(c, rig.bus.ambient);
    void this.attachAtlas(c);
    return c;
  }
  private ready(key: string, gap: number, cost: number, tier: Tier): AudioContext | null {
    if (!this.on || !this.ctx) return null;
    const t = performance.now();
    const prev = this.last.get(key);
    if (prev !== undefined && t - prev < gap) return null;
    if (!this.vox.fits(cost, tier)) return null;
    this.last.set(key, t);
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
  private out(): AudioNode {
    const fx = this.bus.fx as GainNode;
    return this.spot && this.ctx ? this.buses.input(this.ctx, fx, this.spot) : fx;
  }
  private duck(depth: number, hold: number): void {
    if (!this.ctx || !this.musicDuck) return;
    const t = this.ctx.currentTime;
    const g = this.musicDuck.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(Math.max(0.05, g.value), t);
    g.linearRampToValueAtTime(depth, t + 0.035);
    g.setValueAtTime(depth, t + hold);
    g.linearRampToValueAtTime(1, t + hold + 0.55);
  }

  /** Plays the clip `bankKey` as `cue` says (rate-limited by `key`). */
  playCue(key: string, cue: Cue, scale = 1, bankKey = key): void {
    const c = this.ready(key, cue.gap, 1, cue.tier);
    const buf = c && (cue.spec ? this.bank.pick(c, bankKey, cue.spec) : this.bank.pickLoaded(bankKey));
    if (!buf) return;
    const src = c.createBufferSource();
    src.buffer = buf;
    const rate = cue.jitter > 0 ? 1 + (chance() * 2 - 1) * cue.jitter : 1;
    src.playbackRate.value = rate;
    const g = c.createGain();
    g.gain.value = Math.max(0.001, cue.vol * scale);
    src.connect(g).connect(this.out());
    const t = c.currentTime;
    const end = t + buf.duration / rate + 0.02;
    this.vox.track(src);
    src.start(t);
    src.stop(end);
    if (cue.duck) this.duck(cue.duck[0], cue.duck[1]);
    if (!cue.solo) return;
    chokeVoice(this.solo.get(cue.solo), t);
    this.solo.set(cue.solo, { src, gain: g, end });
  }

  private cue(k: CueKey, scale = 1): void {
    this.playCue(k, CUES[k], scale);
  }

  private begin(src: AudioScheduledSourceNode, t: number, dur: number, loopOffset = true): void {
    this.vox.track(src);
    if (loopOffset && 'buffer' in src) (src as AudioBufferSourceNode).start(t, chance() * NOISE_SEC);
    else src.start(t);
    src.stop(t + dur);
  }

  forge(milestone: boolean): void {
    this.cue(milestone ? 'anvil' : 'hammer');
  }
  thump(v = 1): void {
    this.cue('thump', v);
  }
  crack(): void {
    this.cue('crack');
  }
  /** Bow release (v < 0.55) or heavy torsion ballista shot (v >= 0.55). */
  twang(v = 0.4): void {
    this.cue(v >= 0.55 ? 'ballista' : 'twang', Math.min(1.2, 0.75 + v * 0.5));
  }
  slash(v = 1): void {
    this.cue('slash', v);
  }
  hit(crit = false): void {
    this.cue(crit ? 'crit' : 'hit');
  }
  splat(fire = false): void {
    this.cue(fire ? 'splatFire' : 'splat');
  }
  boom(v = 1): void {
    this.cue('boom', v);
  }
  frost(heavy = false): void {
    this.cue(heavy ? 'frostHeavy' : 'frost');
  }
  zap(): void {
    this.cue('zap');
  }
  heal(): void {
    this.cue('heal');
  }
  cast(kind: CastKind): void {
    this.playCue(`cast:${kind}`, castCue(kind));
  }
  build(upgrade = false): void {
    this.cue(upgrade ? 'upgrade' : 'build');
  }
  coin(): void {
    this.cue('coin');
  }
  loot(tier: number): void {
    this.playCue(...lootCue(tier));
  }
  fanfare(kind: FanfareKind): void {
    this.playCue(`fanfare:${kind}`, fanfareCue(kind));
  }
  crash(): void {
    this.cue('crash');
  }
  tickClock(): void {
    this.cue('clock');
  }
  slam(bell = false): void {
    this.cue(bell ? 'bell' : 'slam');
  }
  groan(): void {
    this.cue('groan');
  }
  /** Unit acknowledgement on select / order; mono-chokes any active voice so dialogue never clashes. */
  ack(key: string, voice: AckVoice, kind: AckKind): void {
    const bankKey = `ack:${key}:${kind}`;
    const spec = cachedAckSpec(this.ackSpecs, bankKey, voice, kind);
    this.playCue(`ack:${key}`, { spec, gap: ACK_GAP, tier: 1, vol: 0.94, jitter: 0, solo: 'ack' }, 1, bankKey);
  }
  horn(): void {
    this.cue('horn');
  }
  alert(): void {
    this.cue('alert');
  }
  deny(): void {
    this.cue('deny');
  }
  /** Thunder from a strike `dist` m away: starts after the sound's travel time, quieter the farther it is. */
  thunder(dist: number): void {
    const c = this.ready('thunder', 800, 2, 2);
    if (!c) return;
    const sample = this.bank.pickLoaded('thunder');
    playThunder(c, this.out(), dist, this.buf as AudioBuffer, (s, t, d) => this.begin(s, t, d, !sample), sample);
    this.duck(0.74, 1.1);
  }
  /** Footfall on `surface` (loudness `v`); tier 0 ambient chatter, one per 30 ms. */
  step(surface: Surface, v = 1): void {
    this.playCue('step', stepCue(surface), v, `step:${surface}`);
  }
  roar(): void {
    this.cue('roar');
  }
}
