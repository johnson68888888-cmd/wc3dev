// Plays the court: what lands from its signs, what builds up from the clocks of its moves.

import { cueAt } from '../audio/sound-at.ts';
import { mageCast } from '../audio/sovereigns.ts';
import { ARCANE_MOVES, type ArcaneNote, arcaneCue, arcaneNote } from '../data/arcane-sound.ts';
import { clipDue } from '../data/cast-sound.ts';
import type { Mage } from './mage.ts';
import { REALM } from './realm.ts';
import { MAGES } from './roster.ts';

const say = (x: number, z: number, n: ArcaneNote | undefined): void => {
  if (n) cueAt(x, z, n[0], arcaneCue(n));
};
const played = new WeakMap<Mage, { clip: string; t: number }>();
/** Metres off the picture at which one is still heard. */
const EAR = 14;
let upTo = 0;
export function hearCourt(lag: number, sees: (x: number, z: number, r: number) => boolean): void {
  const now = REALM.time - lag;
  // another match
  if (upTo > now + 1) upTo = now;
  for (const s of REALM.signs)
    if (s.at > upTo && s.at <= now && sees(s.x, s.z, EAR)) say(s.x, s.z, arcaneNote(s.kind, s.size));
  upTo = now;
  for (const m of MAGES) hearMage(m, m.t - lag, sees);
}
function hearMage(m: Mage, t: number, sees: (x: number, z: number, r: number) => boolean): void {
  const was = played.get(m);
  const from = was?.clip === m.clip && was.t <= t ? was.t : 0;
  played.set(m, { clip: m.clip, t });
  if (t > 0 && sees(m.x, m.z, EAR)) {
    if (m.clip === 'Ultimate' && from <= 0) mageCast(m.id, m.x, m.z);
    say(m.x, m.z, clipDue(ARCANE_MOVES[`${m.id}.${m.clip}`] ?? [], from, t));
  }
}
