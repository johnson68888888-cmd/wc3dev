// One-shot admission ahead of spatial delays: one audible source per kind per window even in a dense swarm.
import type { Cue } from '@wc3dev/sfx';
import { type BattleClip, MIX, type SpokenLine } from '../data/battle-sound.ts';
import { REPORT } from '../data/soundscape.ts';
import { SOUND_SPATIAL } from '../data/view.ts';
import { CAM } from '../render/camera.ts';
import { inSight } from '../world/vision.ts';
import { Snd } from './sound.ts';
import { cueAt } from './sound-at.ts';
import { forgetCombat, noteCombat } from './surroundings.ts';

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
  if (!admit(x, z, key, cue)) return;
  if (key.startsWith('atk-') || cue === MIX.crush || cue === MIX.power) noteCombat(x, z);
  cueAt(x, z, key, cue, scale);
}

/** Notifications, UI feedback and explicitly announced map-wide events. */
export function notice(key: BattleClip, cue: Cue = MIX.work): void {
  if (Snd.on) Snd.playCue(key, cue);
}

export function speakLine(line: SpokenLine, cue: Cue = MIX.herald): void {
  if (Snd.on) Snd.playCue(line, cue);
}

export function speechAt(x: number, z: number, line: SpokenLine, cue: Cue = MIX.call): void {
  if (cue === MIX.troop && Snd.speaking) return;
  if (admit(x, z, line, cue)) cueAt(x, z, line, cue);
}

let warning: 'en-herald-6' | 'en-herald-7' | undefined;
let reportAt = 0;
let nextWall = 0;

/** Let the impact lead. A breach replaces a pending attack, even if many walls took damage in this frame. */
export function wallReport(breach: boolean): void {
  const now = performance.now();
  if (warning === 'en-herald-7' || (!breach && (warning || now < nextWall))) return;
  warning = breach ? 'en-herald-7' : 'en-herald-6';
  reportAt = now + (breach ? REPORT.breach : REPORT.attack);
  if (breach) nextWall = now + REPORT.settle;
}

export function hearReport(playing: boolean): void {
  if (!warning) return;
  const late = performance.now() - reportAt;
  if (!playing || !Snd.on || late >= REPORT.expire) warning = undefined;
  else if (late >= 0 && !Snd.speaking) {
    speakLine(warning);
    warning = undefined;
  }
}

export function clearBattleSounds(): void {
  warning = undefined;
  nextWall = 0;
  forgetCombat();
  Snd.cancelPendingVoice();
  last.clear();
}
