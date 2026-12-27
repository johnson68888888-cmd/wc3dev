// Vocal gestures on the leaders' real state changes. A phase change can change the body, even for the same camp.
import { type BattleClip, MIX, type SpokenLine } from '../data/battle-sound.ts';
import type { CalamityId } from '../data/calamity.ts';
import { GUARD_KEY } from '../data/hall-posts.ts';
import { notice, soundField, speakLine, speechAt } from './battle.ts';

const mageSpells: Partial<Record<string, SpokenLine>> = {
  F1: 'en:arcane-lord:order',
  S03A: 'en:arcane-goddess:order',
  S07: 'en:arcane-empress:order',
  E01S: 'en-pyre-magister-4',
  E02R: 'en:frost-saint:order',
  E04R: 'en-thunder-arbiter-3',
  E05R: 'en:time-weaver:order',
};
export function mageCast(id: string, x: number, z: number): void {
  const line = mageSpells[id];
  if (line) speechAt(x, z, line, MIX.lord);
}

/** These births and transformations also put up a public banner, so never pan towards a hidden nest. */
export function calamityArrival(form: CalamityId): void {
  if (form === 'V12') {
    notice('unit-pale-widow-select', MIX.veil);
    speakLine('en:pale-widow:select', MIX.lord);
  } else notice(`unit-${GUARD_KEY[form]}-select`, MIX.guard);
}

const SIGNATURE = new Set([
  'Devour',
  'Knell',
  'Uproot',
  'Sunder',
  'Blades',
  'Seven',
  'Banquet',
  'Puppets',
  'Beats',
  'Ram',
  'Overload',
]);
export function calamityCharge(form: CalamityId, move: string, x: number, z: number): void {
  if (!SIGNATURE.has(move)) return;
  const key: BattleClip = `unit-${GUARD_KEY[form]}-order`;
  // The first quiet heartbeat has to come through the turbine, which runs for the whole cast.
  soundField(x, z, key, MIX.guard, move === 'Beats' ? 0.21 : 1);
}

export function rewindVoice(stage: number): void {
  if (!stage) {
    notice('cast-rewind', MIX.power);
    speakLine('en-father-6', MIX.lord);
  } else {
    notice('cue-seal', MIX.power);
    speakLine('en-father-4', MIX.lord);
  }
}
export function fatherAnticipation(x: number, z: number, stage: number): void {
  if (!stage) speechAt(x, z, 'en-father-knell', MIX.toll);
  else soundField(x, z, 'cast-knell-rise', MIX.spell);
}
