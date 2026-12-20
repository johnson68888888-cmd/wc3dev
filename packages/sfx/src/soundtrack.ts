// Music plus day / night ambience, pumped by a timer while sound is on.
import { Ambience, type AmbienceKind } from './ambience.ts';
import { Music, type MusicLoopSource } from './music.ts';
import type { MusicMood } from './music-score.ts';

/** Scheduler period, ms: well under the music's look-ahead. */
const PUMP_MS = 100;

export class Soundtrack {
  private readonly music: Music;
  private readonly amb: Ambience;
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(
    c: AudioContext,
    musicOut: AudioNode,
    ambientOut: AudioNode,
    noise: AudioBuffer,
    loopBuf?: MusicLoopSource,
  ) {
    this.music = new Music(c, musicOut, noise, loopBuf);
    this.amb = new Ambience(c, ambientOut);
  }

  set(m: MusicMood, a: AmbienceKind): void {
    this.music.setMood(m);
    this.amb.set(a);
    this.pump();
  }

  /** Upgrades active procedural music to a decoded studio loop once an atlas finishes loading. */
  refresh(): void {
    this.music.refresh();
  }

  /** Starts or stops the scheduler (sound on / muted). */
  run(on: boolean): void {
    clearInterval(this.timer);
    this.timer = on ? setInterval(() => this.pump(), PUMP_MS) : undefined;
    if (on) this.pump();
  }

  private pump(): void {
    this.music.tick();
    this.amb.tick();
  }
}
