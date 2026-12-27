// Horde and neutral creature voice triggers: click-select playback and throttled battle skill callouts (view only).
import type { AckKind } from '@wc3dev/sfx';
import { type HordeVoiceKey, hordeRankCallKey, hordeVoiceSpec, zombieVoiceKey } from '../data/horde-ack.ts';
import { hostType } from '../data/legion.ts';
import { helperOf } from '../hud/zombie-name.ts';
import { inSight } from '../world/vision.ts';
import { Z } from '../zombies/zombies.ts';
import { Snd } from './sound.ts';
import { ackAt } from './sound-at.ts';

/** Minimum repeat interval for boss and elite battle skill callouts, ms. */
const BOSS_CALL_GAP_MS = 4500;
const RANK_CALL_GAP_MS = 5500;
const lastCall = new Map<string, number>();

function callDue(key: string, minGapMs: number): boolean {
  if (minGapMs <= 0) return true;
  const now = performance.now();
  const prev = lastCall.get(key);
  if (prev !== undefined && now - prev < minGapMs) return false;
  lastCall.set(key, now);
  return true;
}

/** Plays the clicked zombie or neutral creature's select voice or vocalization. */
export function ackZombie(row: number): void {
  const key = hostType(Z.host[row])?.id ?? helperOf(row) ?? zombieVoiceKey(Z.type[row], Z.rank[row]);
  Snd.ack(key, hordeVoiceSpec(key), 'select');
}

/** Plays a full-presence Horde boss voice callout (arrival, phase shift, fury). */
export function hordeCall(key: HordeVoiceKey, kind: AckKind, minGapMs = BOSS_CALL_GAP_MS): void {
  if (!callDue(`${key}:${kind}`, minGapMs)) return;
  Snd.ack(key, hordeVoiceSpec(key), kind);
}

/** Plays a spatially placed Horde boss or elite voice callout at world ground point `(x, z)`. */
export function hordeCallAt(
  key: HordeVoiceKey,
  kind: AckKind,
  x: number,
  z: number,
  minGapMs = BOSS_CALL_GAP_MS,
): void {
  if (Snd.speaking || !inSight(x, z) || !callDue(`${key}:${kind}`, minGapMs)) return;
  ackAt(x, z, key, hordeVoiceSpec(key), kind);
}

/** Plays a throttled spatial battle callout when a ranked Horde elite performs its signature strike. */
export function hordeRankCall(rank: number, x: number, z: number): void {
  const key = hordeRankCallKey(rank);
  if (key) hordeCallAt(key, 'order', x, z, RANK_CALL_GAP_MS);
}

/** Clears battle voice cooldowns when starting a new game. */
export function hordeVoiceReset(): void {
  lastCall.clear();
}
