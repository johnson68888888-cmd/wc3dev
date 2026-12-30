// Every clip of a body: what its key poses, its gait and its cloth come to at a moment of it.
import { posed, resting } from './actor.mjs';
import { trail } from './cloth.mjs';
import { stand, walk } from './gaits.mjs';
import { larva, SECONDS } from './larva.mjs';
import { ARCANE } from './moves-arcane.mjs';
import { CALAMITY } from './moves-calamity.mjs';
import { SKY } from './moves-sky.mjs';
import { track } from './tracks.mjs';

export const MOVES = { ...SKY, ...ARCANE, ...CALAMITY };
const secondsOf = (id) => MOVES[id]?.seconds ?? SECONDS;
const STEPS = { Idle: 80, Walk: 60, Attack: 80, Hurt: 30, Death: 60 };
/** How much the cloth stirs in a clip. */
const AIR = { Idle: 0.5, Walk: 1.1, Attack: 0.4, Hurt: 0.4, Death: 0.3 };

function player(rig, id, high) {
  const m = MOVES[id];
  const stance = { ...resting(rig, high), ...m.stance };
  if (id === 'calamity-fallen') stance.spread = [0];
  const tracks = Object.fromEntries(
    ['Attack', 'Hurt', 'Death'].map((name) => [name, track(stance, m[name], { ends: name !== 'Death' })]),
  );
  return (clip, t) => {
    const now =
      clip === 'Idle' ? stand(stance, m.calm, t) : clip === 'Walk' ? walk(stance, m.gait, t) : tracks[clip](t);
    const pose = posed(rig, high, now, m.kit);
    const loose = now.loose[0];
    trail(pose, t, { air: AIR[clip], lean: now.lean[0] * (1 - loose), loose, spread: now.spread?.[0] ?? 0 });
    return pose;
  };
}
export function clips(rig, id, high) {
  const play = MOVES[id] ? player(rig, id, high) : (clip, t) => larva(rig, clip, t);
  for (const [clip, seconds] of Object.entries(secondsOf(id)))
    rig.clip(clip, seconds, (t) => play(clip, t).local, STEPS[clip]);
}
