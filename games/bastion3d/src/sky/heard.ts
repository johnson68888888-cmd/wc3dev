// Plays what happens at the sky forge: blows from the war's notes, charges from the clocks of fighters and towers.

import { soundField } from '../audio/battle.ts';
import { Snd } from '../audio/sound.ts';
import { cueAt } from '../audio/sound-at.ts';
import { MIX } from '../data/battle-sound.ts';
import { SKY_CUES, type SkySound, skyNoteSound, skySoundDue } from '../data/sky-sound.ts';
import { STORM_GUN, TOWER } from '../data/sky-war.ts';
import { FIGHTERS, TOWERS } from './roster.ts';
import type { Sees } from './sight.ts';
import { SHOW_REACH } from './sight.ts';
import { WAR } from './war.ts';

const firstRound = TOWER.T02.fire[0] + 1 / STORM_GUN.rate;
const tails = [TOWER.T02.fire[1] - 1.17, TOWER.T02.fire[1] - 0.59];

/** One recorded barrage and two short tail bursts per sixty actual tracers. */
function gun(x: number, z: number, from: number, t: number): void {
  if (from < firstRound && t >= firstRound) soundField(x, z, 'atk-barrage', MIX.volley);
  for (const at of tails) if (from < at && t >= at) soundField(x, z, 'atk-rotary', MIX.rotary);
}
const say = (x: number, z: number, k: SkySound | '' | undefined): void => {
  if (k === 'lift' && Snd.atlasReady) soundField(x, z, 'atk-missile', MIX.heavy);
  else if (k === 'rounds' && Snd.atlasReady) return;
  else if (k) cueAt(x, z, `sky:${k}`, SKY_CUES[k]);
};
/** Clip and second up to which each has been heard. */
const heard = new WeakMap<object, { clip: string; t: number }>();
function follow(who: { x: number; z: number; id: string }, clip: string, t: number): void {
  const was = heard.get(who);
  const from = was?.clip === clip && was.t <= t ? was.t : 0;
  heard.set(who, { clip, t });
  if (t <= 0) return;
  if (who.id === 'T02' && Snd.atlasReady) gun(who.x, who.z, from, t);
  const sound = skySoundDue(who.id, clip, from, t);
  if (who.id === 'J2' && sound === 'roar') soundField(who.x, who.z, 'unit-sky-emperor-order', MIX.guard);
  else say(who.x, who.z, sound);
  if (from <= 0 && t <= 0.25) emperor(who, clip);
}
function emperor(who: { x: number; z: number; id: string }, clip: string): void {
  if (who.id === 'J2' && clip === 'Breath') soundField(who.x, who.z, 'unit-sky-emperor-select', MIX.guard);
  if (who.id === 'J2' && clip === 'Ascend') soundField(who.x, who.z, 'unit-sky-ascended-select', MIX.guard);
  if (who.id === 'J3' && (clip === 'End' || clip === 'Verdict'))
    soundField(who.x, who.z, 'unit-sky-ascended-order', MIX.guard);
}
let felt = 0;
/** `lag`: how far the picture runs behind the clock. */
export function hearWar(lag: number, sees: Sees): void {
  const now = WAR.time - lag;
  for (const n of WAR.notes)
    if (n.at > felt && n.at <= now && sees(n.x, n.z, SHOW_REACH)) say(n.x, n.z, skyNoteSound(n.kind, n.size));
  felt = now;
  for (const f of FIGHTERS) if (sees(f.x, f.z, 12)) follow(f, f.clip, f.t - lag);
  for (const w of TOWERS) if (sees(w.x, w.z, SHOW_REACH)) follow(w, 'fire', w.shown);
}
