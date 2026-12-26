// One-shot admission ahead of spatial delays: one audible source per kind per window even in a dense swarm.
import type { Cue } from '@wc3dev/sfx';
import { type BattleClip, MIX, type SpokenLine } from '../data/battle-sound.ts';
import { SOUND_SPATIAL } from '../data/view.ts';
import { CAM } from '../render/camera.ts';
import { inSight } from '../world/vision.ts';
import { resolvedVoiceLang, Snd } from './sound.ts';
import { cueAt } from './sound-at.ts';

const last = new Map<string, number>();
const radius2 = SOUND_SPATIAL.range ** 2;

function admit(x: number, z: number, key: string, cue: Cue): boolean {
  if (!Snd.on || (x - CAM.tx) ** 2 + (z - CAM.tz) ** 2 >= radius2) return false;
  const now = performance.now();
  const previous = last.get(key);
  if ((previous !== undefined && now - previous < cue.gap) || !inSight(x, z)) return false;
  last.set(key, now);
  return true;
}

export function soundField(x: number, z: number, key: BattleClip, cue: Cue = MIX.blow, scale = 1): void {
  if (admit(x, z, key, cue)) cueAt(x, z, key, cue, scale);
}

/** Notifications, UI feedback and explicitly announced map-wide events. */
export function notice(key: BattleClip, cue: Cue = MIX.work): void {
  if (Snd.on) Snd.playCue(key, cue);
}

export function speakLine(line: SpokenLine, cue: Cue = MIX.herald): void {
  if (Snd.on && resolvedVoiceLang() === 'en') Snd.playCue(line, cue);
}

export function speechAt(x: number, z: number, line: SpokenLine, cue: Cue = MIX.call): void {
  if (resolvedVoiceLang() === 'en' && admit(x, z, line, cue)) cueAt(x, z, line, cue);
}

export function clearBattleSounds(): void {
  Snd.cancelPendingVoice();
  last.clear();
}
