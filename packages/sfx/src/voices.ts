// One-shot voice budget (live source count with priority tiers) and per-parameter shared filters.
import { TIER_LIMIT, type Tier, VOICE_CAP } from './sfx-data.ts';

export class Voices {
  /** Sources started by one-shots and not yet ended. */
  live = 0;
  private readonly filters = new Map<AudioNode, Map<BiquadFilterType, Map<number, Map<number, BiquadFilterNode>>>>();

  /** True if `cost` more sources fit under the tier's share of the cap. */
  fits(cost: number, tier: Tier): boolean {
    return this.live + cost <= VOICE_CAP * TIER_LIMIT[tier];
  }

  /** Counts `s` until it ends. */
  track = (s: AudioScheduledSourceNode): void => {
    this.live++;
    s.onended = () => {
      this.live--;
    };
  };

  /** One filter per `dest` / type / frequency / Q, feeding `dest`; sounds with static parameters share it. */
  shared(c: AudioContext, dest: AudioNode, type: BiquadFilterType, freq: number, q = 1): BiquadFilterNode {
    let byType = this.filters.get(dest);
    if (!byType) {
      byType = new Map();
      this.filters.set(dest, byType);
    }
    let byFreq = byType.get(type);
    if (!byFreq) {
      byFreq = new Map();
      byType.set(type, byFreq);
    }
    let byQ = byFreq.get(freq);
    if (!byQ) {
      byQ = new Map();
      byFreq.set(freq, byQ);
    }
    let f = byQ.get(q);
    if (!f) {
      f = c.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      f.connect(dest);
      byQ.set(q, f);
    }
    return f;
  }
}

export type Track = Voices['track'];
