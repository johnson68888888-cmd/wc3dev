// Pose the seven-clip hero on the shared horde path. His spell origin follows the animated joint tracks.
import { lerp } from '@wc3dev/core';
import type { Crowd } from '@wc3dev/figure';
import { FATHER_TRACK, verseAt } from '../data/father.ts';
import { fatherCast } from '../fx/father-rites.ts';
import { RITE } from '../fx/ritual-batch.ts';
import { TONE } from '../fx/ritual-mats.ts';
import { FATHER_SOCKETS, fatherClip, readFather } from '../render/father-pose.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { SOL } from '../units/units.ts';
import { Z } from './zombies.ts';

export function poseFather(i: number, m: Crowd['next'], a: number): void {
  m.b3 = FATHER_TRACK;
  if (m.mode === ANIM.die) return;
  const attacking = m.mode === ANIM.attack;
  const target = SOL[Z.tgt[i]];
  const t = Z.mt[i] + a / SIM_HZ;
  const verse = verseAt(Z.mt[i]);
  let phase = 0;
  if (attacking) {
    const aimed = !!target;
    phase = Math.max(0, Math.min(0.9999, aimed ? (t - verse.start) / verse.skill.seconds : (t / 2 + Z.vr[i]) % 1));
    if (aimed) m.mode = fatherClip(verse.skill.key);
    m.mt = phase;
    m.vr = 0;
  } else if (m.mode === ANIM.idle) {
    m.mt = 1 / 6;
    phase = (G.time * m.mt + m.vr) % 1;
  } else phase = (m.ph / (2 * Math.PI)) % 1;
  readFather(m.mode, phase, m.x, m.y, m.z, m.yaw, m.s);
  const heart = FATHER_SOCKETS[2];
  RITE.star.face(
    heart.x + Math.sin(m.yaw) * 0.34,
    heart.y - 0.22,
    heart.z + Math.cos(m.yaw) * 0.34,
    0.32,
    0.45 + 0.17 * Math.cos(G.time * 5.1),
    TONE.ichor,
  );
  if (!attacking || !target?.alive) return;
  if (Z.mt[i] < verse.hit - 1e-5)
    fatherCast(verse.skill, phase, m.x, m.z, lerp(target.px, target.x, a), lerp(target.pz, target.z, a));
}
