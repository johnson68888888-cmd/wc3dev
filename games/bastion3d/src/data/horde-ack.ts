// Horde and neutral creature voice keys and fallback timbres (pure data table, no DOM or renderer imports).
import type { AckVoice } from '@wc3dev/sfx';
import { wildKind } from './frontier.ts';
import { GUARD_KEY, guardOf } from './hall-posts.ts';
import { lordId } from './lords.ts';
import { ZRANK, ZTYPE } from './zombies.ts';

/** Only the father speaks among the base horde ranks. Legion members use their own model IDs. */
export const HORDE_SPEAKING_KEYS = ['father'] as const;
export const HORDE_CREATURE_KEYS = [
  'king',
  'champion',
  'leader',
  'witch',
  'elite',
  'ram',
  'breaker',
  'bloat',
  'spitter',
  'runner',
  'fat',
  'walker',
] as const;
export type HordeVoiceKey = (typeof HORDE_SPEAKING_KEYS)[number] | (typeof HORDE_CREATURE_KEYS)[number];

const SPEAKING_SET = new Set<string>(HORDE_SPEAKING_KEYS);
const HORDE_FALLBACK: AckVoice = { hz: 120, glide: 0.72, blips: 2, len: 0.14, wave: 'sawtooth', cut: 900 };
const CREATURE_FALLBACK: AckVoice = { hz: 96, glide: 0.65, blips: 2, len: 0.16, wave: 'sawtooth', cut: 720 };

const RANK_VOICE: Partial<Record<number, HordeVoiceKey>> = {
  [ZRANK.father]: 'father',
  [ZRANK.champion]: 'champion',
  [ZRANK.leader]: 'leader',
  [ZRANK.witch]: 'witch',
  [ZRANK.elite]: 'elite',
  [ZRANK.ram]: 'ram',
  [ZRANK.breaker]: 'breaker',
  [ZRANK.bloat]: 'bloat',
  [ZRANK.spitter]: 'spitter',
};

const RANK_CALL_KEY: Partial<Record<number, HordeVoiceKey>> = {
  [ZRANK.champion]: 'champion',
  [ZRANK.leader]: 'leader',
  [ZRANK.elite]: 'elite',
  [ZRANK.ram]: 'ram',
};

const TYPE_VOICE: Record<number, HordeVoiceKey> = {
  [ZTYPE.boss]: 'king',
  [ZTYPE.runner]: 'runner',
  [ZTYPE.fat]: 'fat',
  [ZTYPE.walker]: 'walker',
};

/** Fallback synthetic timbre when the stereo sample atlas has not finished decoding yet. */
export function hordeVoiceSpec(key: string): AckVoice {
  return SPEAKING_SET.has(key) ? HORDE_FALLBACK : CREATURE_FALLBACK;
}

/** Resolves a zombie or neutral creature row's `(type, rank)` to its voice atlas key. */
export function zombieVoiceKey(type: number, rank: number): string {
  const guard = guardOf(rank);
  if (guard) return GUARD_KEY[guard];
  const lord = lordId(rank);
  if (lord) return lord;
  const wild = wildKind(rank);
  if (wild) return wild;
  return RANK_VOICE[rank] ?? TYPE_VOICE[type] ?? 'walker';
}

/** Ranked Horde key that plays a battle callout on `E.rankStrike`, or undefined when silent. */
export function hordeRankCallKey(rank: number): HordeVoiceKey | undefined {
  return RANK_CALL_KEY[rank];
}
