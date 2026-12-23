// Plays what happens at the sky forge: blows from the war's notes, charges from the clocks of fighters and towers.
import { cueAt } from '../audio/sound-at.ts';
import { SKY_CUES, type SkySound, skyNoteSound, skySoundDue } from '../data/sky-sound.ts';
import { FIGHTERS, TOWERS } from './roster.ts';
import type { Sees } from './sight.ts';
import { SHOW_REACH } from './sight.ts';
import { WAR } from './war.ts';

const say = (x: number, z: number, k: SkySound | '' | undefined): void => {
  if (k) cueAt(x, z, `sky:${k}`, SKY_CUES[k]);
};
/** Clip and second up to which each has been heard. */
const heard = new WeakMap<object, { clip: string; t: number }>();
function follow(who: { x: number; z: number; id: string }, clip: string, t: number): void {
  const was = heard.get(who);
  const from = was?.clip === clip && was.t <= t ? was.t : 0;
  heard.set(who, { clip, t });
  if (t > 0) say(who.x, who.z, skySoundDue(who.id, clip, from, t));
}
let felt = 0;
/** `lag`: how far the picture runs behind the clock. */
export function hearWar(lag: number, sees: Sees): void {
  const now = WAR.time - lag;
  for (const n of WAR.notes)
    if (n.at > felt && n.at <= now && sees(n.x, n.z, SHOW_REACH)) say(n.x, n.z, skyNoteSound(n.kind, n.size));
  felt = now;
  for (const f of FIGHTERS) if (sees(f.x, f.z, 12)) follow(f, f.clip, f.t - lag);
  for (const w of TOWERS) follow(w, 'fire', w.shown);
}
