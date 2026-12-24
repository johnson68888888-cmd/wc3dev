// Pose the seven-clip hero on the shared horde path. His spell origin follows the animated joint tracks.
import { lerp } from '@wc3dev/core';
import type { Crowd } from '@wc3dev/figure';
import { REWIND } from '../data/calamity-war.ts';
import { FATHER, FATHER_TRACK, poseBeat, verseAt } from '../data/father.ts';
import { ZT } from '../data/zombies.ts';
import { vestments } from '../fx/father-regalia.ts';
import { poseDust, poseKneeling } from '../fx/father-rewind.ts';
import { fatherCast } from '../fx/father-rites.ts';
import { fatherClip, readFather } from '../render/father-pose.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { SOL } from '../units/units.ts';
import { kneeling } from '../unsealed/rewind.ts';
import { faceX, faceZ, siegeMark } from './siege-cast.ts';
import { Z } from './zombies.ts';

/** On his knees, or falling to dust after that. */
function rewinds(i: number, m: Crowd['next'], a: number): boolean {
  const kneels = kneeling(i);
  if (kneels >= 0) poseKneeling(m, kneels + a / SIM_HZ, G.time);
  else if (m.mode === ANIM.die && Z.wave[i] && G.time - G.unsealed.rewound < REWIND.dust) poseDust(m, m.mt);
  return kneels >= 0;
}
export function poseFather(i: number, m: Crowd['next'], a: number): void {
  m.b3 = FATHER_TRACK;
  if (rewinds(i, m, a) || m.mode === ANIM.die) return;
  const attacking = m.mode === ANIM.attack;
  const target = SOL[Z.tgt[i]];
  const t = Z.mt[i] + a / SIM_HZ;
  const b = siegeMark(i);
  const verse = verseAt(b ? 0 : Z.mt[i]);
  const aimed = !!target || !!b;
  let phase = 0;
  if (attacking) {
    phase = castPhase(i, t);
    m.mt = phase;
    if (aimed) {
      m.mode = fatherClip(verse.skill.key);
      m.mt = poseBeat(verse.skill.key, phase);
    }
    m.vr = 0;
  } else if (m.mode === ANIM.idle) {
    m.mt = 1 / 6;
    phase = (G.time * m.mt + m.vr) % 1;
  } else phase = (m.ph / (2 * Math.PI)) % 1;
  readFather(m.mode, attacking ? m.mt : phase, m.x, m.y, m.z, m.yaw, m.s);
  vestments(attacking && aimed ? verse.skill.key : -1, phase, G.time + a / SIM_HZ);
  if (!attacking) return;
  showCast(i, m.x, m.z, a, phase);
}
function castPhase(i: number, t: number): number {
  if (siegeMark(i)) return (t / ZT[Z.type[i]].atk) % 1;
  if (!SOL[Z.tgt[i]]) return (t / 2 + Z.vr[i]) % 1;
  const verse = verseAt(Z.mt[i]);
  return Math.max(0, Math.min(0.9999, (t - verse.start) / verse.skill.seconds));
}
function showCast(i: number, x: number, z: number, a: number, phase: number): void {
  const b = siegeMark(i);
  const verse = verseAt(b ? 0 : Z.mt[i]);
  const target = SOL[Z.tgt[i]];
  if (b?.alive) {
    if (phase < FATHER.contact) fatherCast(verse.skill, phase, x, z, faceX(i, b), faceZ(i, b));
    return;
  }
  if (!target?.alive) return;
  if (Z.mt[i] < verse.hit - 1e-5)
    fatherCast(verse.skill, phase, x, z, lerp(target.px, target.x, a), lerp(target.pz, target.z, a));
}
