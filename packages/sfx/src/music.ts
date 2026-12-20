// Procedural music: schedules bars of the current style a little ahead and crossfades between moods.
import { rng } from '@wc3dev/core';
import { braam, DUCK, drum, riser } from './music-drums.ts';
import { type DrumHit, MUSIC_STYLES, type MusicMood, type MusicStyle } from './music-score.ts';
import { bass, bell, lead, pad, pluck, staccato } from './music-voices.ts';
import { reverb } from './rig.ts';
import type { Rig } from './synth.ts';

type StyleKey = keyof typeof MUSIC_STYLES;
/** Lookup returning a decoded studio loop buffer for `mood`, or null to fall back to procedural synthesis. */
export type MusicLoopSource = (mood: StyleKey) => AudioBuffer | null;
/** Bars are scheduled once they start within this many seconds. */
const AHEAD = 0.4;
/** Crossfade seconds: out of the old mood, into the new one. */
const FADE_OUT = 2.5;
const FADE_IN = 1.5;
/** Music sits well under the effects: about -25 dBFS RMS after the compressor at full volume. */
const LEVEL = 0.35;
/** Studio loops are already mastered at -17 LUFS with real concert-hall IR, routed straight into `musicDuck`. */
const STUDIO_LEVEL = 0.65;

export class Music {
  mood: MusicMood = 'none';
  private readonly c: AudioContext;
  private readonly out: AudioNode;
  private readonly loopBuf?: MusicLoopSource;
  private readonly rigs: Record<StyleKey, Rig>;
  private readonly echoDelay: DelayNode;
  private studio: { mood: StyleKey; src: AudioBufferSourceNode; gain: GainNode } | null = null;
  /** own seeded stream: the soundtrack never draws from a simulation's random numbers */
  private readonly rnd = rng(0x51ab);
  private next = 0;
  private bar = 0;

  /** Builds the reverb, echo and one bus per style into `out`. */
  constructor(c: AudioContext, out: AudioNode, noise: AudioBuffer, loopBuf?: MusicLoopSource) {
    this.c = c;
    this.out = out;
    this.loopBuf = loopBuf;
    const level = c.createGain();
    level.gain.value = LEVEL;
    level.connect(out);
    const room = reverb(c, 2.8);
    room.connect(level);
    this.echoDelay = c.createDelay(2);
    const fb = c.createGain();
    fb.gain.value = 0.32;
    this.echoDelay.connect(fb).connect(this.echoDelay);
    this.echoDelay.connect(room);
    const rig = (s: MusicStyle): Rig => {
      const bus = c.createGain();
      bus.gain.value = 0.0001;
      bus.connect(level);
      const send = c.createGain();
      send.gain.value = s.wet;
      bus.connect(send).connect(room);
      // plucks, bells and leads also ring on, quietly, in the shared echo
      const echo = c.createGain();
      echo.gain.value = 0.35;
      echo.connect(this.echoDelay);
      // tonal voices pass a gain the big drums duck (side-chain pumping); drums go straight to the bus
      const duck = c.createGain();
      duck.connect(bus);
      return { c, out: duck, hit: bus, echo, noise };
    };
    this.rigs = {
      calm: rig(MUSIC_STYLES.calm),
      dark: rig(MUSIC_STYLES.dark),
      tense: rig(MUSIC_STYLES.tense),
      battle: rig(MUSIC_STYLES.battle),
    };
  }

  /** Switches mood: crossfades to a seamless studio orchestral loop if loaded, else falls back to procedural bars. */
  setMood(m: MusicMood): void {
    if (m === this.mood) return;
    const t = this.c.currentTime;
    if (this.mood !== 'none') fade(this.rigs[this.mood].hit as GainNode, t, 0.0001, FADE_OUT);
    this.stopStudio(t, FADE_OUT);
    this.mood = m;
    if (m === 'none') return;
    const buf = this.loopBuf?.(m) ?? null;
    if (buf) {
      this.startStudio(m, buf, t);
      return;
    }
    fade(this.rigs[m].hit as GainNode, t, MUSIC_STYLES[m].level, FADE_IN);
    this.echoDelay.delayTime.setValueAtTime((60 / MUSIC_STYLES[m].bpm) * 0.75, t);
    this.next = t + 0.05;
    this.bar = 0;
  }

  /** Crossfades an active procedural mood into its studio loop once an audio atlas finishes decoding. */
  refresh(): void {
    if (this.mood === 'none' || this.studio?.mood === this.mood) return;
    const buf = this.loopBuf?.(this.mood) ?? null;
    if (!buf) return;
    const t = this.c.currentTime;
    fade(this.rigs[this.mood].hit as GainNode, t, 0.0001, FADE_IN);
    this.stopStudio(t, FADE_IN);
    this.startStudio(this.mood, buf, t);
  }

  private startStudio(m: StyleKey, buf: AudioBuffer, t: number): void {
    const gain = this.c.createGain();
    gain.gain.value = 0.0001;
    gain.connect(this.out);
    const src = this.c.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.connect(gain);
    src.start(t);
    fade(gain, t, STUDIO_LEVEL, FADE_IN);
    this.studio = { mood: m, src, gain };
  }

  private stopStudio(t: number, sec: number): void {
    const cur = this.studio;
    if (!cur) return;
    this.studio = null;
    fade(cur.gain, t, 0.0001, sec);
    try {
      cur.src.stop(t + sec + 0.05);
    } catch {
      /* already stopped */
    }
  }

  /** Call often (≥ 4 Hz): schedules every bar that starts within AHEAD seconds (skipped while a studio loop plays). */
  tick(): void {
    if (this.mood === 'none' || this.studio) return;
    const now = this.c.currentTime;
    if (this.next < now) this.next = now + 0.05;
    const s = MUSIC_STYLES[this.mood];
    const r = this.rigs[this.mood];
    while (this.next < now + AHEAD) {
      this.playBar(s, r, this.next);
      this.next += (60 / s.bpm) * 4;
      this.bar++;
    }
  }

  private playBar(s: MusicStyle, r: Rig, t: number): void {
    const beat = 60 / s.bpm;
    const ci = Math.floor(this.bar / s.barsPerChord) % s.chords.length;
    const up = s.climb ? Math.floor(this.bar / s.climb.every) % s.climb.steps : 0;
    const [root, ...voicing] = s.chords[ci].map((n) => n + up);
    if (this.bar % s.barsPerChord === 0) this.chord(s, r, t, voicing);
    this.build(s, r, t, root, up);
    this.bassLine(s, r, t, root);
    if (s.arp) this.arp(s.arp, r, t, beat, voicing);
    if (s.lead && this.rnd() < s.lead.odds) this.phrase(s.lead, r, t, beat, voicing);
    if (s.bell) this.bells(s.bell, r, t, beat);
    if (s.drums) this.drums(s.drums, r, t, beat);
    if (s.ostinato) this.ostinato(s.ostinato, r, t, beat, root);
  }

  /** Battle build-up: motif by tier, hats, braams, risers. */
  private build(s: MusicStyle, r: Rig, t: number, root: number, up: number): void {
    const beat = 60 / s.bpm;
    const tier = s.tiers ? Math.min(s.tiers.hats.length - 1, Math.floor(this.bar / s.tiers.bars)) : 2;
    if (s.motif && tier > 0) this.motif(s.motif, r, t, beat, up + (tier > 1 ? 12 : 0));
    if (s.tiers) this.pattern(s.tiers.hats[tier], r, t, beat, s.tiers.hatGain);
    if (s.braam && this.bar % s.braam.every === 0) braam(r, t, root, beat * 4 * s.braam.bars, s.braam.gain);
    if (s.riser && this.bar % s.riser.every === s.riser.every - 1) riser(r, t, root + 24, beat * 4, s.riser.gain);
  }

  /** Pad (and brass stab) on a chord change, held for the chord's bars. */
  private chord(s: MusicStyle, r: Rig, t: number, voicing: readonly number[]): void {
    const beat = 60 / s.bpm;
    const dur = beat * 4 * s.barsPerChord + 0.2;
    for (const n of voicing) pad(r, s.pad.voice, t, n, dur, s.pad.gain);
    if (s.stab) for (const n of [voicing[0] - 12, ...voicing]) lead(r, 'brass', t, n, beat * 0.5, s.stab.gain);
  }

  private bassLine(s: MusicStyle, r: Rig, t: number, root: number): void {
    const st = s.bass.steps;
    const eighth = 60 / s.bpm / 2;
    for (let i = 0; i < st.length; i++) {
      if (st[i] < 0) continue;
      let j = i + 1;
      while (j < st.length && st[j] < 0) j++;
      bass(r, t + i * eighth, root + st[i], (j - i) * eighth, s.bass.gain * this.human(), s.bass.drive);
    }
  }

  private arp(a: NonNullable<MusicStyle['arp']>, r: Rig, t: number, beat: number, voicing: readonly number[]): void {
    for (let i = 0; i < 8; i++) {
      if (this.rnd() >= a.odds) continue;
      const n = voicing[(i + this.bar) % voicing.length] + a.octave;
      pluck(r, t + (i * beat) / 2 + this.jitter(), n, a.gain * this.human());
    }
  }

  /** A short melodic walk over the scale, starting near a chord tone and resting on one. */
  private phrase(
    l: NonNullable<MusicStyle['lead']>,
    r: Rig,
    t: number,
    beat: number,
    voicing: readonly number[],
  ): void {
    const sc = l.scale;
    let k = nearest(sc, voicing[Math.floor(this.rnd() * voicing.length)] + 12);
    let at = this.rnd() < 0.5 ? 0 : 1;
    while (at < 4) {
      const len = Math.min(4 - at, RHYTHM[Math.floor(this.rnd() * RHYTHM.length)]);
      lead(r, l.voice, t + at * beat + this.jitter(), sc[k], len * beat * 0.95, l.gain * this.human());
      at += len;
      k = Math.max(0, Math.min(sc.length - 1, k + STEP[Math.floor(this.rnd() * STEP.length)]));
    }
  }

  private motif(m: NonNullable<MusicStyle['motif']>, r: Rig, t: number, beat: number, up: number): void {
    for (const [at, n, len] of m.bars[this.bar % m.bars.length])
      lead(r, m.voice, t + at * beat, n + up, len * beat * 0.92, m.gain * this.human());
  }

  private bells(b: NonNullable<MusicStyle['bell']>, r: Rig, t: number, beat: number): void {
    for (let i = 0; i < 4; i++)
      if (this.rnd() < b.odds)
        bell(r, t + i * beat, b.notes[Math.floor(this.rnd() * b.notes.length)], b.gain * this.human());
  }

  private drums(d: NonNullable<MusicStyle['drums']>, r: Rig, t: number, beat: number): void {
    const k = this.bar % 4;
    this.pattern(k === 3 ? d.fill : k === 0 ? (d.first ?? d.steps) : d.steps, r, t, beat, d.gain);
  }

  /** Sixteen drum steps; big hits duck the tonal voices. */
  private pattern(steps: string, r: Rig, t: number, beat: number, gain: number): void {
    const duck = (r.out as GainNode).gain;
    for (let i = 0; i < steps.length; i++) {
      const hit = steps[i] as DrumHit | '.';
      if (hit === '.') continue;
      const at = t + (i * beat) / 4;
      drum(r, hit, at, gain * this.human());
      if (!DUCK[hit]) continue;
      duck.setValueAtTime(1 - DUCK[hit], at);
      duck.linearRampToValueAtTime(1, at + 0.22);
    }
  }

  private ostinato(o: NonNullable<MusicStyle['ostinato']>, r: Rig, t: number, beat: number, root: number): void {
    for (let i = 0; i < o.steps.length; i++)
      if (o.steps[i] >= 0) staccato(r, t + (i * beat) / 4, root + o.octave + o.steps[i], o.gain * this.human());
  }

  /** Velocity spread so repeats do not sound machine-made. */
  private human(): number {
    return 0.85 + this.rnd() * 0.3;
  }

  private jitter(): number {
    return this.rnd() * 0.012;
  }
}

/** Note lengths in beats a phrase picks from; scale steps between its notes. */
const RHYTHM = [0.5, 1, 1, 1.5, 2] as const;
const STEP = [-2, -1, -1, 1, 1, 2, 0] as const;

/** Index of the scale note closest to `midi`. */
function nearest(scale: readonly number[], midi: number): number {
  let best = 0;
  for (let i = 1; i < scale.length; i++) if (Math.abs(scale[i] - midi) < Math.abs(scale[best] - midi)) best = i;
  return best;
}

/** Ramps a bus gain from where it is now to `v` over `sec` seconds. */
function fade(g: GainNode, t: number, v: number, sec: number): void {
  g.gain.cancelScheduledValues(t);
  g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), t);
  g.gain.exponentialRampToValueAtTime(v, t + sec);
}
