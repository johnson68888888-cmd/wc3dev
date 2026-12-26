// Follow each visible attacker's animation clock. Pausing, changing speed or borrowing a rig never queues old hits.
import { soundField, speechAt } from '../audio/battle.ts';
import { type BattleClip, MIX } from '../data/battle-sound.ts';
import { HOST, type HostType, type Strike, type Technique } from '../data/legion.ts';
import { FINISHERS, GESTURES } from '../data/legion-sound.ts';
import { UNIT_SOUNDS } from '../data/unit-sound.ts';

interface Beat {
  at: number;
  clip: BattleClip;
  scale: number;
  hit?: Strike;
}
function finisher(unit: HostType, move: Technique): Beat[] {
  return FINISHERS[unit.id].map(([clip, db, prelude, index]) => {
    const hit = index === undefined ? undefined : move.events[index];
    return { at: hit?.time ?? prelude, clip, scale: 10 ** (db / 20), hit };
  });
}
function lead(clip: BattleClip): Beat {
  return { at: 0, clip, scale: clip.startsWith('ready-') ? 0.76 : 0.38 };
}
function gestures(unit: HostType, move: Technique, index: number): Beat[] {
  const [wind, release, impact] = GESTURES[unit.id][index];
  const beats: Beat[] = wind ? [lead(wind)] : [];
  let next = -1;
  let sent = -1;
  for (const hit of [...move.events].sort((a, b) => a.time - b.time)) {
    if (hit.time < next) continue;
    const at = Math.max(0, hit.release ?? hit.time - 0.065);
    if (at - sent > 0.16) {
      beats.push({ at, clip: release, scale: next < 0 ? 0.81 : 0.46 });
      sent = at;
    }
    beats.push({ at: hit.time, clip: impact, scale: next < 0 ? 0.93 : 0.61, hit });
    next = hit.time + (unit.id === 'E06' ? 0.23 : 0.17);
  }
  return beats;
}
export const HOST_BEATS = new Map<Technique, readonly Beat[]>();
for (const unit of HOST) {
  unit.moves.forEach((move, index) => {
    const beats = move.key === 'R' ? finisher(unit, move) : gestures(unit, move, index);
    HOST_BEATS.set(
      move,
      beats.sort((a, b) => a.at - b.at),
    );
  });
}

interface Source {
  owner: number;
  pose: { x: number; z: number };
  sound: HostPlayback;
}
export class HostPlayback {
  move?: Technique;
  owner = -1;
  time = 0;
  next = 0;
  bodyOwner = -1;
  plant = -1;
  health = 0;
  lastSeen = -1;
}

/** F02's feet plant at 0 and 0.5 of Walk. Start afresh on entry, on a new rig owner or after a camera cut. */
export function hearBurden(source: Source, phase: number, hp: number, now: number, casting: boolean): void {
  const { sound, owner, pose } = source;
  const plant = phase < 0 ? -1 : Math.floor(phase * 2);
  if (sound.bodyOwner === owner && now >= sound.lastSeen && now - sound.lastSeen <= 0.25 && hp > 0) {
    if (sound.plant >= 0 && plant > sound.plant) soundField(pose.x, pose.z, UNIT_SOUNDS.F02.step, MIX.tread);
    if (!casting && hp < sound.health) soundField(pose.x, pose.z, UNIT_SOUNDS.F02.wound, MIX.guard, 0.75);
  }
  sound.bodyOwner = owner;
  sound.plant = plant;
  sound.health = hp;
  sound.lastSeen = now;
}
// Contacts can outlive a rig (F08 acid) and belong to the simulation's final aim, even after a stun or a save.
export function hostImpact(x: number, index: number, z: number, strike: number, slot: number): void {
  const unit = HOST[slot - 1];
  const move = unit.moves[index];
  const hit = move.events[strike];
  const beats = HOST_BEATS.get(move);
  if (!beats) return;
  const mix = unit.boss && move.key !== 'A' ? MIX.crush : unit.boss ? MIX.heavy : MIX.blow;
  for (const beat of beats) {
    if (beat.hit === hit) soundField(x, z, beat.clip, mix, beat.scale);
  }
}
export function hearMove(source: Source, unit: HostType, move: Technique, time: number): void {
  const { sound, owner, pose } = source;
  const power = move.key === 'R';
  if (sound.owner !== owner || sound.move !== move || sound.time > time + 0.01) {
    sound.owner = owner;
    sound.move = move;
    sound.next = 0;
    if (time <= 0.2 && power && unit.id === 'F04') speechAt(pose.x, pose.z, 'en:F04:order', MIX.lord);
  }
  sound.time = time;
  const beats = HOST_BEATS.get(move);
  if (!beats) return;
  while (sound.next < beats.length && beats[sound.next].at <= time) {
    const beat = beats[sound.next++];
    if (!beat.hit && time - beat.at <= 0.2)
      soundField(pose.x, pose.z, beat.clip, unit.boss ? MIX.heavy : MIX.blow, beat.scale);
  }
}
