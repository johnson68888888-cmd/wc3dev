// Body and contact sounds of a packed foe use the recorded type and rank, even if the row has been reused.
import { MIX } from '../data/battle-sound.ts';
import { zombieVoiceKey } from '../data/horde-ack.ts';
import { hostType } from '../data/legion.ts';
import { UNIT_SOUNDS } from '../data/unit-sound.ts';
import { ZRANK, ZTYPE } from '../data/zombies.ts';
import { soundField } from './battle.ts';

function body(type: number, rank: number) {
  const key = rank < 0 ? hostType(-rank)?.id : zombieVoiceKey(type, rank);
  return UNIT_SOUNDS[key as keyof typeof UNIT_SOUNDS] ?? UNIT_SOUNDS.walker;
}

export function foeFell(x: number, z: number, rank: number, type: number): void {
  soundField(x, z, body(type, rank).die, MIX.room);
}
export function foeStirs(x: number, z: number, rank: number, type: number): void {
  if (rank !== ZRANK.none) return;
  if (type === ZTYPE.walker) soundField(x, z, 'unit-walker-select', MIX.guard, 0.62);
  else if (type === ZTYPE.runner) soundField(x, z, 'unit-runner-select', MIX.guard, 0.62);
  else if (type === ZTYPE.fat) soundField(x, z, 'unit-fat-select', MIX.guard, 0.7);
}
export function foeClaws(x: number, z: number, rank: number, type: number): void {
  soundField(x, z, body(type, rank).attack, MIX.swarm);
  if (rank !== ZRANK.none) return;
  if (type === ZTYPE.walker) soundField(x, z, 'unit-walker-order', MIX.guard, 0.54);
  else if (type === ZTYPE.runner) soundField(x, z, 'unit-runner-order', MIX.guard, 0.52);
  else if (type === ZTYPE.fat) soundField(x, z, 'unit-fat-order', MIX.guard, 0.6);
}
export function rankedBlow(x: number, z: number, _scale: number, rank: number): void {
  soundField(x, z, body(ZTYPE.fat, rank).attack, MIX.heavy);
}
