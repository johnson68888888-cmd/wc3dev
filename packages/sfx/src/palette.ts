// Named effects and acknowledgements shared by all mixers.
import { ACK_GAP, type AckKind, type AckVoice, cachedAckSpec } from './ack.ts';
import type { BakeSpec } from './bank.ts';
import { CUES, type Cue, type CueKey, castCue, fanfareCue, lootCue, stepCue } from './fx-cue.ts';
import type { CastKind } from './fx-magic.ts';
import type { FanfareKind } from './fx-ui.ts';
import type { Surface } from './sfx-data.ts';

interface PlaybackOptions {
  /** A speaker's sample key, independent of the interface language. */
  ackKey?: (key: string, kind: AckKind) => string;
  /** Use recorded ambient layers in place of procedural wind, rain and fire. */
  sampledAmbience?: boolean;
}

export abstract class Palette {
  private readonly ackSpecs = new Map<string, BakeSpec>();
  protected readonly options: PlaybackOptions;
  constructor(options: PlaybackOptions = {}) {
    this.options = options;
  }
  abstract playCue(key: string, cue: Cue, scale?: number, bankKey?: string): void;
  private cue(k: CueKey, scale = 1): void {
    this.playCue(k, CUES[k], scale);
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
  ack(key: string, voice: AckVoice, kind: AckKind, sample?: string): void {
    const bankKey = sample ?? this.options.ackKey?.(key, kind) ?? `ack:${key}:${kind}`;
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
  /** Footfall on `surface` (loudness `v`); tier 0 ambient chatter, one per 30 ms. */
  step(surface: Surface, v = 1): void {
    this.playCue('step', stepCue(surface), v, `step:${surface}`);
  }
  roar(): void {
    this.cue('roar');
  }
}
